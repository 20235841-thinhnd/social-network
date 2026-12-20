import { Types } from 'mongoose';
import { Comment } from '@/models/Comment';
import { CommentLike, PostLike } from '@/models/ContentLike';
import { MediaAsset } from '@/models/MediaAsset';
import { Post, postContentLimit, postPrivacies, PostPrivacy } from '@/models/Post';
import { User } from '@/models/User';
import { ContentError, objectId, textField } from './contentHttp';
import { removePostMedia } from './contentMedia';
import { contentTransaction, newestFirst, postVisibility, requireOwner, requirePost } from './contentVisibility';
import { serializePosts } from './contentViews';
import { needsToxicityReview } from './toxicity/classifier';

function privacyValue(value: unknown): PostPrivacy {
  if (!postPrivacies.includes(value as PostPrivacy)) throw new ContentError(400, 'Quyền riêng tư không hợp lệ');
  return value as PostPrivacy;
}

function externalUrl(value: unknown, field: string) {
  if (value === undefined) return undefined;
  const input = textField(value, field, 2048);
  try {
    const url = new URL(input);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    // Invalid links share the same field error as unsupported protocols.
  }
  throw new ContentError(400, `${field} phải là URL HTTP hoặc HTTPS hợp lệ`);
}

function pageParam(query: URLSearchParams, name: string, fallback: number, max: number) {
  const params = query.getAll(name);
  if (!params.length) return fallback;
  const value = Number(params[0]);
  if (params.length !== 1 || !/^\d+$/.test(params[0]) || !Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new ContentError(400, `${name} phải là số nguyên từ 1 đến ${max}`);
  }
  return value;
}

export async function getFeed(viewer: Types.ObjectId, query: URLSearchParams) {
  const page = pageParam(query, 'page', 1, 1_000_000);
  const limit = pageParam(query, 'limit', 20, 50);
  const skip = (page - 1) * limit;
  const filter = await postVisibility(viewer, 'feed');
  const [total, posts] = await Promise.all([
    Post.countDocuments(filter),
    Post.find(filter).sort(newestFirst).skip(skip).limit(limit).lean(),
  ]);
  const data = await serializePosts(posts, viewer);
  return { data, meta: { page, limit, total, hasMore: data.length > 0 && skip + data.length < total } };
}

export async function getUserPosts(viewer: Types.ObjectId, value: string) {
  const user = await User.findOne(/^[a-f\d]{24}$/i.test(value) ? { _id: value } : { username: value.toLowerCase() })
    .select('_id').lean();
  if (!user) throw new ContentError(404, 'Không tìm thấy người dùng');
  const posts = await Post.find(await postVisibility(viewer, user._id)).sort(newestFirst).lean();
  return serializePosts(posts, viewer);
}

export async function getPost(viewer: Types.ObjectId, id: Types.ObjectId) {
  const post = await requirePost(id, viewer);
  const [data] = await serializePosts([post], viewer);
  return data;
}

export async function createPost(viewer: Types.ObjectId, body: Record<string, unknown>) {
  const content = body.content === undefined ? '' : textField(body.content, 'content', postContentLimit);
  const privacy = body.privacy === undefined ? 'PUBLIC' : privacyValue(body.privacy);
  const image = externalUrl(body.image, 'image');
  const video = externalUrl(body.video, 'video');
  const mediaId = body.mediaId === undefined ? undefined : objectId(body.mediaId, 'mediaId');
  const attachments = [image, video, mediaId].filter(Boolean).length;
  if ((!content && !attachments) || attachments > 1) {
    throw new ContentError(400, 'Bài viết cần nội dung hoặc một tệp đính kèm');
  }
  if (privacy !== 'PUBLIC' && (image || video)) {
    throw new ContentError(400, 'Bài viết giới hạn người xem phải dùng media được tải lên Circlo');
  }

  const post = await contentTransaction(async session => {
    const post = new Post({
      authorId: viewer, content, privacy, image, video, mediaId,
      aiFlagged: needsToxicityReview(content),
    });
    if (mediaId) {
      const attached = await MediaAsset.updateOne({ _id: mediaId, ownerId: viewer, postId: null },
        { $set: { postId: post._id } }, { session });
      if (!attached.modifiedCount) throw new ContentError(404, 'Không tìm thấy media có thể đính kèm');
    }
    await post.save({ session });
    await User.updateOne({ _id: viewer }, { $inc: { postsCount: 1 } }, { session });
    return post;
  });
  const [data] = await serializePosts([post], viewer);
  return data;
}

export async function updatePost(viewer: Types.ObjectId, id: Types.ObjectId, body: Record<string, unknown>) {
  if (!Object.keys(body).length || Object.keys(body).some(key => key !== 'content' && key !== 'privacy')) {
    throw new ContentError(400, 'Chỉ hỗ trợ cập nhật content hoặc privacy');
  }
  const content = body.content === undefined ? undefined : textField(body.content, 'content', postContentLimit);
  const privacy = body.privacy === undefined ? undefined : privacyValue(body.privacy);
  const post = await contentTransaction(async session => {
    const post = await requirePost(id, viewer, session);
    requireOwner(post.authorId, viewer);
    if (content !== undefined) {
      post.content = content;
      post.aiFlagged = needsToxicityReview(content);
    }
    if (privacy !== undefined) post.privacy = privacy;
    if (!post.content && !post.image && !post.video && !post.mediaId) {
      throw new ContentError(400, 'Bài viết cần nội dung hoặc một tệp đính kèm');
    }
    if (post.privacy !== 'PUBLIC' && (post.image || post.video)) {
      throw new ContentError(400, 'Bài viết có URL media bên ngoài chỉ hỗ trợ PUBLIC');
    }
    return post.save({ session });
  });
  const [data] = await serializePosts([post], viewer);
  return data;
}

export async function deletePost(viewer: Types.ObjectId, id: Types.ObjectId) {
  const mediaId = await contentTransaction(async session => {
    const post = await requirePost(id, viewer, session);
    requireOwner(post.authorId, viewer);
    await Post.deleteOne({ _id: id }, { session });
    const commentIds = await Comment.find({ postId: id }).select('_id').session(session).lean();
    await CommentLike.deleteMany({ commentId: { $in: commentIds.map(comment => comment._id) } }, { session });
    await Comment.deleteMany({ postId: id }, { session });
    await PostLike.deleteMany({ postId: id }, { session });
    await User.updateOne({ _id: viewer, postsCount: { $gt: 0 } }, { $inc: { postsCount: -1 } }, { session });
    return post.mediaId;
  });
  if (mediaId) {
    await removePostMedia(mediaId).catch(() => console.warn('Cloudinary cleanup pending for media', String(mediaId)));
  }
  return { success: true };
}
