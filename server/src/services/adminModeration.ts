import mongoose from 'mongoose';
import { Comment } from '@/models/Comment';
import { Post, contentStatuses } from '@/models/Post';
import { Report } from '@/models/Report';
import { User, type IUser } from '@/models/User';
import { logAdminAction, notifyUsers, searchRegex } from './adminService';

export type ContentStatus = (typeof contentStatuses)[number];
export const STATUS_LABEL: Record<ContentStatus, string> = {
  PUBLISHED: 'Hiển thị',
  REPORTED: 'Bị báo cáo',
  HIDDEN: 'Đã ẩn',
};

const authorFields = 'name username avatar status';

/** Điều kiện tìm kiếm theo nội dung hoặc theo tên/username tác giả. */
export async function contentSearchFilter(q: string | null) {
  const regex = searchRegex(q);
  if (!regex) return {};
  const authors = await User.find({ $or: [{ name: regex }, { username: regex }] }).select('_id').limit(200);
  return { $or: [{ content: regex }, { authorId: { $in: authors.map(a => a._id) } }] };
}

const formatAuthor = (author: any) =>
  author && typeof author === 'object' && 'username' in author
    ? { id: String(author._id), name: author.name, username: author.username, avatar: author.avatar, status: author.status }
    : null;

export const formatAdminPost = (post: any) => ({
  id: String(post._id),
  content: post.content,
  aiFlagged: post.aiFlagged === true,
  image: post.image || '',
  video: post.video || '',
  privacy: post.privacy,
  status: post.status,
  likesCount: post.likesCount,
  commentsCount: post.commentsCount,
  reportsCount: post.reportsCount,
  author: formatAuthor(post.authorId),
  moderationReason: post.moderationReason || '',
  moderatedBy: post.moderatedBy?.name || '',
  moderatedAt: post.moderatedAt || null,
  createdAt: post.createdAt,
});

export const formatAdminComment = (comment: any) => ({
  id: String(comment._id),
  content: comment.content,
  aiFlagged: comment.aiFlagged === true,
  status: comment.status,
  likesCount: comment.likesCount,
  isReply: Boolean(comment.parentId),
  post:
    comment.postId && typeof comment.postId === 'object' && 'content' in comment.postId
      ? { id: String(comment.postId._id), content: String(comment.postId.content).slice(0, 120) }
      : { id: String(comment.postId), content: '' },
  author: formatAuthor(comment.authorId),
  moderationReason: comment.moderationReason || '',
  moderatedBy: comment.moderatedBy?.name || '',
  moderatedAt: comment.moderatedAt || null,
  createdAt: comment.createdAt,
});

export const populateAdminPost = (query: any) =>
  query.populate('authorId', authorFields).populate('moderatedBy', 'name');
export const populateAdminComment = (query: any) =>
  query.populate('authorId', authorFields).populate('postId', 'content').populate('moderatedBy', 'name');

/**
 * Đổi trạng thái bài viết/bình luận. Khi ẩn: thông báo cảnh báo cho tác giả và đóng các
 * báo cáo đang mở về nội dung đó (RESOLVED + HIDE_CONTENT).
 */
export async function moderateContent(
  admin: IUser,
  kind: 'POST' | 'COMMENT',
  id: string,
  status: ContentStatus,
  reason: string
) {
  const Model: mongoose.Model<any> = kind === 'POST' ? Post : Comment;
  const doc = await Model.findById(id);
  if (!doc) return null;

  const oldStatus = doc.status as ContentStatus;
  doc.status = status;
  doc.moderationReason = reason;
  doc.moderatedBy = admin._id;
  doc.moderatedAt = new Date();
  await doc.save({ timestamps: false });

  const label = kind === 'POST' ? 'bài viết' : 'bình luận';
  const action = status === 'HIDDEN' ? `Ẩn ${label}` : status === 'PUBLISHED' ? `Khôi phục ${label}` : `Đánh dấu ${label} bị báo cáo`;
  await logAdminAction(
    admin,
    action,
    id,
    `${action} từ ${STATUS_LABEL[oldStatus]} sang ${STATUS_LABEL[status]}${reason ? ` — Lý do: ${reason}` : ''}`,
    kind
  );

  if (status === 'HIDDEN' && oldStatus !== 'HIDDEN') {
    await notifyUsers(admin, [doc.authorId], {
      type: 'WARNING',
      title: `Nội dung của bạn đã bị ẩn`,
      message: `Một ${label} của bạn đã bị quản trị viên ẩn${reason ? `: ${reason}` : ' do vi phạm tiêu chuẩn cộng đồng'}.`,
    });
    await Report.updateMany(
      { type: kind, targetId: id, status: { $in: ['PENDING', 'IN_REVIEW'] } },
      {
        $set: {
          status: 'RESOLVED',
          resolvedBy: admin._id,
          resolvedAt: new Date(),
          actionTaken: 'HIDE_CONTENT',
          resolutionNote: reason || `Đã ẩn ${label}`,
        },
      }
    );
  }

  const populated = await (kind === 'POST' ? populateAdminPost : populateAdminComment)(Model.findById(id)).lean();
  return kind === 'POST' ? formatAdminPost(populated) : formatAdminComment(populated);
}
