import mongoose, { ClientSession, Types } from 'mongoose';
import { Comment, commentContentLimit, maxCommentDepth } from '@/models/Comment';
import { CommentLike, PostLike } from '@/models/ContentLike';
import { Post, visibleStatuses } from '@/models/Post';
import { User } from '@/models/User';
import { emitNotification } from '@/realtime/emitter';
import { formatNotification } from './notificationService';
import { ContentError, objectId, textField } from './contentHttp';
import { contentTransaction, lockedAuthorIds, requireOwner, requirePost } from './contentVisibility';
import { serializeComment, serializeComments } from './contentViews';
import { needsToxicityReview } from './toxicity/classifier';

type InteractionType = 'POST_LIKE' | 'POST_COMMENT' | 'COMMENT_REPLY';
const notificationText: Record<InteractionType, string> = {
  POST_LIKE: 'đã thích bài viết của bạn',
  POST_COMMENT: 'đã bình luận về bài viết của bạn',
  COMMENT_REPLY: 'đã trả lời bình luận của bạn',
};

interface PendingRealtimeNotification {
  _id: Types.ObjectId;
  recipientId: Types.ObjectId;
  actorId: Types.ObjectId;
  type: InteractionType;
  message: string;
  targetUrl: string;
  read: boolean;
  createdAt: Date;
}

async function notify(
  recipientId: Types.ObjectId,
  actorId: Types.ObjectId,
  type: InteractionType,
  post: { _id: Types.ObjectId; authorId: Types.ObjectId },
  session: ClientSession
): Promise<PendingRealtimeNotification | null> {
  if (recipientId.equals(actorId)) return null;
  const content = notificationText[type];
  const createdAt = new Date();
  const targetUrl = `/profile/${post.authorId}#post-${post._id}`;
  const res = await mongoose.connection.db!.collection('notifications').insertOne(
    {
      recipientId,
      actorId,
      type,
      title: 'Tương tác mới',
      message: content,
      content,
      read: false,
      postId: post._id,
      targetUrl,
      createdAt,
    },
    { session }
  );
  return {
    _id: res.insertedId as Types.ObjectId,
    recipientId,
    actorId,
    type,
    message: content,
    targetUrl,
    read: false,
    createdAt,
  };
}

async function emitInteractionNotification(pending: PendingRealtimeNotification | null) {
  if (!pending) return;
  try {
    const actor = await User.findById(pending.actorId).select('name username avatar').lean();
    emitNotification(
      pending.recipientId.toString(),
      formatNotification({
        ...pending,
        actorId: actor || pending.actorId,
      })
    );
  } catch (err) {
    console.warn('⚠️  Không thể phát sóng realtime notification:', err);
  }
}

async function lockPost(id: Types.ObjectId, session: ClientSession) {
  // Serialize changes to dependent rows with changes to ownership-visible post state.
  await Post.updateOne({ _id: id }, { $inc: { interactionVersion: 1 } }, { session, timestamps: false });
}

function likeState(body: Record<string, unknown>) {
  if (!Object.keys(body).length) return undefined;
  if (typeof body.isLiked !== 'boolean' || Object.keys(body).length !== 1) {
    throw new ContentError(400, 'isLiked phải là giá trị boolean');
  }
  return body.isLiked;
}

export async function likePost(viewer: Types.ObjectId, id: Types.ObjectId, body: Record<string, unknown>) {
  const state = likeState(body);
  let pendingNotification: PendingRealtimeNotification | null = null;
  const result = await contentTransaction(async session => {
    const post = await requirePost(id, viewer, session);
    await lockPost(id, session);
    const filter = { postId: id, userId: viewer };
    const previous = Boolean(await PostLike.exists(filter).session(session));
    const isLiked = state ?? !previous;
    let likesCount = post.likesCount;
    if (isLiked !== previous) {
      if (isLiked) {
        await PostLike.create([filter], { session });
        pendingNotification = await notify(post.authorId, viewer, 'POST_LIKE', post, session);
      } else {
        await PostLike.deleteOne(filter, { session });
      }
      likesCount = Math.max(0, likesCount + (isLiked ? 1 : -1));
      await Post.updateOne({ _id: id }, { $set: { likesCount } }, { session });
    }
    return { id: String(id), isLiked, likesCount };
  });
  await emitInteractionNotification(pendingNotification);
  return result;
}

function commentContent(body: Record<string, unknown>) {
  const content = textField(body.content, 'content', commentContentLimit);
  if (!content) throw new ContentError(400, 'Bình luận cần có nội dung');
  return content;
}

async function requireComment(id: Types.ObjectId, session: ClientSession, postId?: Types.ObjectId) {
  const filter = { status: { $in: visibleStatuses }, ...(postId ? { postId } : {}) };
  const comment = await Comment.findOne({
    _id: id,
    ...filter,
    authorId: { $nin: await lockedAuthorIds(session) },
  }).session(session).lean();
  if (comment) {
    let parentId = comment.parentId;
    let ancestors = 0;
    while (parentId && ancestors < maxCommentDepth) {
      const parent = await Comment.findOne({ _id: parentId, postId: comment.postId, status: filter.status })
        .select('parentId').session(session).lean();
      if (!parent) throw new ContentError(404, 'Không tìm thấy bình luận');
      parentId = parent.parentId;
      ancestors++;
    }
    if (!parentId) return { ...comment, depth: ancestors };
  }
  throw new ContentError(404, 'Không tìm thấy bình luận');
}

export async function getComments(viewer: Types.ObjectId, postId: Types.ObjectId) {
  await requirePost(postId, viewer);
  return serializeComments(postId, viewer);
}

export async function createComment(viewer: Types.ObjectId, postId: Types.ObjectId, body: Record<string, unknown>) {
  const content = commentContent(body);
  const parentId = body.parentId === undefined ? null : objectId(body.parentId, 'parentId');
  let pendingNotification: PendingRealtimeNotification | null = null;
  const comment = await contentTransaction(async session => {
    const post = await requirePost(postId, viewer, session);
    await lockPost(postId, session);
    const parent = parentId ? await requireComment(parentId, session, postId) : null;
    const depth = parent ? parent.depth + 1 : 0;
    if (depth > maxCommentDepth) throw new ContentError(400, 'Đã đạt giới hạn cấp phản hồi');
    const [comment] = await Comment.create([{
      postId, authorId: viewer, content, parentId, aiFlagged: needsToxicityReview(content),
    }], { session });
    await Post.updateOne({ _id: postId }, { $inc: { commentsCount: 1 } }, { session });
    pendingNotification = await notify(
      parent?.authorId ?? post.authorId,
      viewer,
      parent ? 'COMMENT_REPLY' : 'POST_COMMENT',
      post,
      session
    );
    return comment;
  });
  await emitInteractionNotification(pendingNotification);
  return serializeComment(comment, viewer);
}

export async function updateComment(viewer: Types.ObjectId, id: Types.ObjectId, body: Record<string, unknown>) {
  const content = commentContent(body);
  const comment = await contentTransaction(async session => {
    const comment = await requireComment(id, session);
    await requirePost(comment.postId, viewer, session);
    requireOwner(comment.authorId, viewer);
    await lockPost(comment.postId, session);
    await Comment.updateOne({ _id: id }, {
      $set: { content, aiFlagged: needsToxicityReview(content) },
    }, { session });
    return { ...comment, content };
  });
  return serializeComment(comment, viewer);
}

export async function likeComment(viewer: Types.ObjectId, id: Types.ObjectId, body: Record<string, unknown>) {
  const state = likeState(body);
  return contentTransaction(async session => {
    const comment = await requireComment(id, session);
    await requirePost(comment.postId, viewer, session);
    await lockPost(comment.postId, session);
    const filter = { commentId: id, userId: viewer };
    const previous = Boolean(await CommentLike.exists(filter).session(session));
    const isLiked = state ?? !previous;
    let likesCount = comment.likesCount;
    if (isLiked !== previous) {
      if (isLiked) await CommentLike.create([filter], { session });
      else await CommentLike.deleteOne(filter, { session });
      likesCount = Math.max(0, likesCount + (isLiked ? 1 : -1));
      await Comment.updateOne({ _id: id }, { $set: { likesCount } }, { session });
    }
    return { id: String(id), isLiked, likesCount };
  });
}

export async function deleteComment(viewer: Types.ObjectId, id: Types.ObjectId) {
  return contentTransaction(async session => {
    const comment = await requireComment(id, session);
    const post = await requirePost(comment.postId, viewer, session);
    requireOwner(comment.authorId, viewer);
    await lockPost(post._id, session);
    const descendants = new Map<string, Types.ObjectId[]>();
    const all = await Comment.find({ postId: post._id, parentId: { $ne: null } })
      .select('parentId').session(session).lean();
    for (const reply of all) {
      const key = String(reply.parentId);
      const siblings = descendants.get(key) ?? [];
      siblings.push(reply._id);
      descendants.set(key, siblings);
    }
    const ids = [id];
    for (let index = 0; index < ids.length; index++) ids.push(...(descendants.get(String(ids[index])) ?? []));
    await CommentLike.deleteMany({ commentId: { $in: ids } }, { session });
    const { deletedCount: removedCount } = await Comment.deleteMany({ _id: { $in: ids } }, { session });
    await Post.updateOne({ _id: post._id }, { $set: { commentsCount: Math.max(0, post.commentsCount - removedCount) } }, { session });
    return { success: true, removedCount };
  });
}
