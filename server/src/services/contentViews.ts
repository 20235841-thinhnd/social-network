import { Types } from 'mongoose';
import { Comment, IComment } from '@/models/Comment';
import { CommentLike, PostLike } from '@/models/ContentLike';
import { MediaAsset } from '@/models/MediaAsset';
import { IPost, visibleStatuses } from '@/models/Post';
import { User } from '@/models/User';
import { postMediaUrl } from './contentMedia';
import { lockedAuthorIds } from './contentVisibility';

export type PostRecord = IPost & { _id: Types.ObjectId };
export type CommentRecord = IComment & { _id: Types.ObjectId };

async function authors(ids: Types.ObjectId[]) {
  const records = await User.find({ _id: { $in: [...new Map(ids.map(id => [String(id), id])).values()] } })
    .select('name username avatar').lean();
  return new Map(records.map(user => [String(user._id), {
    id: String(user._id), name: user.name, username: user.username, avatar: user.avatar,
  }]));
}

type Authors = Awaited<ReturnType<typeof authors>>;
function authorView(id: Types.ObjectId, users: Authors) {
  return users.get(String(id)) ?? { id: String(id), name: 'Người dùng đã xóa', username: 'deleted' };
}

interface CommentView {
  id: string;
  postId: string;
  author: ReturnType<typeof authorView>;
  content: string;
  createdAt: Date;
  likesCount: number;
  isLiked: boolean;
  replies: CommentView[];
}

function commentView(comment: CommentRecord, users: Authors, likedComments: Set<string>): CommentView {
  return {
    id: String(comment._id), postId: String(comment.postId), author: authorView(comment.authorId, users),
    content: comment.content, createdAt: comment.createdAt, likesCount: comment.likesCount,
    isLiked: likedComments.has(String(comment._id)), replies: [],
  };
}

// Bỏ bình luận bị ẩn và bình luận của tài khoản đang bị khóa (commentsCount tính từ đây nên cũng khớp).
async function visibleComments(ids: Types.ObjectId[]) {
  return Comment.find({
    postId: { $in: ids },
    status: { $in: visibleStatuses },
    authorId: { $nin: await lockedAuthorIds() },
  }).sort({ createdAt: 1, _id: 1 }).lean();
}

function commentForest(comments: CommentRecord[], users: Authors, likedComments: Set<string>) {
  const views = new Map(comments.map(comment => [String(comment._id), commentView(comment, users, likedComments)]));
  const roots = new Map<string, CommentView[]>();
  for (const comment of comments) {
    const view = views.get(String(comment._id))!;
    if (comment.parentId) {
      const parent = views.get(String(comment.parentId));
      if (parent?.postId === view.postId) parent.replies.push(view);
    } else {
      const postRoots = roots.get(view.postId) ?? [];
      postRoots.push(view);
      roots.set(view.postId, postRoots);
    }
  }
  return roots;
}

function branchSize(comments: CommentView[]): number {
  return comments.reduce((count, comment) => count + 1 + branchSize(comment.replies), 0);
}

async function likedCommentIds(comments: CommentRecord[], viewer: Types.ObjectId) {
  if (!comments.length) return new Set<string>();
  const likes = await CommentLike.find({
    commentId: { $in: comments.map(comment => comment._id) }, userId: viewer,
  }).select('commentId').lean();
  return new Set(likes.map(like => String(like.commentId)));
}

export async function serializeComment(comment: CommentRecord, viewer: Types.ObjectId) {
  const [users, likes] = await Promise.all([authors([comment.authorId]), likedCommentIds([comment], viewer)]);
  return commentView(comment, users, likes);
}

export async function serializeComments(postId: Types.ObjectId, viewer: Types.ObjectId) {
  const comments = await visibleComments([postId]);
  const [users, likes] = await Promise.all([authors(comments.map(comment => comment.authorId)), likedCommentIds(comments, viewer)]);
  return commentForest(comments, users, likes).get(String(postId)) ?? [];
}

export async function serializePosts(posts: PostRecord[], viewer: Types.ObjectId) {
  if (!posts.length) return [];
  const ids = posts.map(post => post._id);
  const mediaIds = posts.flatMap(post => post.mediaId ? [post.mediaId] : []);
  const [comments, likes, media] = await Promise.all([
    visibleComments(ids),
    PostLike.find({ postId: { $in: ids }, userId: viewer }).select('postId').lean(),
    mediaIds.length ? MediaAsset.find({ _id: { $in: mediaIds } }).lean() : [],
  ] as const);
  const [users, likedComments] = await Promise.all([
    authors([...posts.map(post => post.authorId), ...comments.map(comment => comment.authorId)]),
    likedCommentIds(comments, viewer),
  ]);
  const forests = commentForest(comments, users, likedComments);
  const likedPosts = new Set(likes.map(like => String(like.postId)));
  const attachments = new Map(media.map(asset => [String(asset._id), asset] as const));

  return posts.map(post => {
    const id = String(post._id);
    const comments = forests.get(id) ?? [];
    const media = attachments.get(String(post.mediaId));
    const mediaUrl = media && postMediaUrl(media);
    return {
      id, author: authorView(post.authorId, users), content: post.content, privacy: post.privacy,
      image: media?.resourceType === 'image' ? mediaUrl : post.image,
      video: media?.resourceType === 'video' ? mediaUrl : post.video,
      createdAt: post.createdAt, likesCount: post.likesCount, commentsCount: branchSize(comments),
      isLiked: likedPosts.has(id), comments,
    };
  });
}
