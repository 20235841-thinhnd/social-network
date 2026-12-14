import mongoose from 'mongoose';
import { Comment } from '@/models/Comment';
import { Message } from '@/models/Message';
import { Post } from '@/models/Post';
import { Report, type IReport } from '@/models/Report';
import { getAdminSettings } from '@/models/AdminSetting';
import { requirePost } from './contentVisibility';
import { User } from '@/models/User';

const oid = (id: string) => (mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null);
const short = (text: unknown, max = 600) => String(text || '').slice(0, max);

export interface ReportTarget {
  exists: boolean;
  label: string;
  content: string;
  status?: string;
  ownerId?: string;
  ownerName?: string;
}

/** Tìm thông tin xem trước + chủ sở hữu của các đối tượng bị báo cáo (gộp truy vấn theo loại). */
export async function resolveReportTargets(reports: Pick<IReport, 'type' | 'targetId'>[]) {
  const idsOf = (type: string) =>
    reports.filter(r => r.type === type).map(r => oid(r.targetId)).filter(Boolean) as mongoose.Types.ObjectId[];
  const userKeys = reports.filter(r => r.type === 'USER').map(r => r.targetId);

  const [posts, comments, messages, users] = await Promise.all([
    Post.find({ _id: { $in: idsOf('POST') } }).populate('authorId', 'name username').lean(),
    Comment.find({ _id: { $in: idsOf('COMMENT') } }).populate('authorId', 'name username').lean(),
    Message.find({ _id: { $in: idsOf('MESSAGE') } }).populate('senderId', 'name username').lean(),
    User.find({
      $or: [{ _id: { $in: userKeys.map(oid).filter(Boolean) } }, { username: { $in: userKeys.map(k => k.toLowerCase()) } }],
    }).lean(),
  ]);

  const owner = (person: any) =>
    person && typeof person === 'object' ? { ownerId: String(person._id), ownerName: `${person.name} (@${person.username})` } : {};
  const map = new Map<string, ReportTarget>();
  posts.forEach((p: any) => map.set(`POST:${p._id}`, { exists: true, label: 'Bài viết', content: short(p.content), status: p.status, ...owner(p.authorId) }));
  comments.forEach((c: any) =>
    map.set(`COMMENT:${c._id}`, { exists: true, label: 'Bình luận', content: short(c.content), status: c.status, ...owner(c.authorId) })
  );
  messages.forEach((m: any) => map.set(`MESSAGE:${m._id}`, { exists: true, label: 'Tin nhắn', content: short(m.content), ...owner(m.senderId) }));
  users.forEach((u: any) => {
    const target: ReportTarget = { exists: true, label: 'Tài khoản', content: `${u.name} (@${u.username})`, status: u.status, ownerId: String(u._id), ownerName: `${u.name} (@${u.username})` };
    map.set(`USER:${u._id}`, target);
    map.set(`USER:${u.username}`, target);
  });

  return (report: Pick<IReport, 'type' | 'targetId'>): ReportTarget =>
    map.get(`${report.type}:${report.type === 'USER' ? report.targetId.toLowerCase() : report.targetId}`) ||
    map.get(`${report.type}:${report.targetId}`) || { exists: false, label: 'Không tìm thấy', content: 'Đối tượng đã bị xóa hoặc không tồn tại' };
}

// ---------------------------------------------------------------------------
// Nghiệp vụ gửi báo cáo & cờ "Bị báo cáo"
// ---------------------------------------------------------------------------

const reportError = (status: number, message: string) => Object.assign(new Error(message), { status });
const OPEN_STATUSES = ['PENDING', 'IN_REVIEW'];

/**
 * Kiểm tra đối tượng bị báo cáo trước khi tạo báo cáo:
 * - phải tồn tại và người báo cáo nhìn thấy được (bài/bình luận chưa bị ẩn, tác giả không bị khóa,
 *   đúng quyền riêng tư; tin nhắn phải thuộc hội thoại của người báo cáo);
 * - không được tự báo cáo chính mình / nội dung của mình.
 * Trả về targetId chuẩn hóa (USER luôn lưu bằng ID) và các khóa dùng để chặn báo cáo trùng.
 */
export async function validateReportTarget(reporter: { _id: mongoose.Types.ObjectId }, type: string, rawTargetId: string) {
  const targetId = String(rawTargetId || '').trim();
  const me = String(reporter._id);

  if (type === 'POST' || type === 'COMMENT') {
    const id = oid(targetId);
    if (!id) throw reportError(404, `Không tìm thấy ${type === 'POST' ? 'bài viết' : 'bình luận'} cần báo cáo`);
    let authorId: mongoose.Types.ObjectId;
    if (type === 'POST') {
      const post = await requirePost(id, reporter._id).catch(() => null);
      if (!post) throw reportError(404, 'Không tìm thấy bài viết cần báo cáo');
      authorId = post.authorId;
    } else {
      const comment = await Comment.findOne({ _id: id, status: { $ne: 'HIDDEN' } }).lean();
      const author = comment && (await User.findById(comment.authorId).select('status').lean());
      const post = comment && author?.status !== 'LOCKED' ? await requirePost(comment.postId, reporter._id).catch(() => null) : null;
      if (!comment || !post) throw reportError(404, 'Không tìm thấy bình luận cần báo cáo');
      authorId = comment.authorId;
    }
    if (String(authorId) === me) throw reportError(400, 'Bạn không thể báo cáo nội dung của chính mình');
    return { targetId: String(id), duplicateKeys: [String(id)] };
  }

  if (type === 'USER') {
    const id = oid(targetId);
    const user = await User.findOne(
      id ? { $or: [{ _id: id }, { username: targetId.toLowerCase() }] } : { username: targetId.toLowerCase().replace(/^@/, '') }
    ).lean();
    if (!user) throw reportError(404, 'Không tìm thấy tài khoản cần báo cáo');
    if (String(user._id) === me) throw reportError(400, 'Bạn không thể báo cáo tài khoản của chính mình');
    // Dữ liệu cũ có báo cáo lưu bằng username → chặn trùng theo cả ID và username.
    return { targetId: String(user._id), duplicateKeys: [String(user._id), user.username] };
  }

  if (type === 'MESSAGE') {
    const id = oid(targetId);
    const message = id ? await Message.findById(id).lean() : null;
    const conversation = message
      ? await mongoose.connection.db!.collection('conversations').findOne({ _id: message.conversationId, participants: reporter._id })
      : null;
    if (!message || !conversation) throw reportError(404, 'Không tìm thấy tin nhắn cần báo cáo');
    if (String(message.senderId) === me) throw reportError(400, 'Bạn không thể báo cáo tin nhắn của chính mình');
    return { targetId: String(id), duplicateKeys: [String(id)] };
  }

  throw reportError(400, 'Loại báo cáo không hợp lệ (POST, COMMENT, USER, MESSAGE)');
}

/**
 * Đồng bộ cờ "Bị báo cáo" của bài viết/bình luận theo số báo cáo đang mở:
 * - đạt ngưỡng trong thiết lập → PUBLISHED chuyển sang REPORTED;
 * - không còn báo cáo nào đang mở (đã từ chối / xử lý xong mà không ẩn) → REPORTED trở về PUBLISHED.
 * Nội dung đã bị Admin ẩn (HIDDEN) giữ nguyên.
 */
export async function syncReportedFlag(type: string, targetId: string) {
  if ((type !== 'POST' && type !== 'COMMENT') || !oid(targetId)) return;
  const Model: mongoose.Model<any> = type === 'POST' ? Post : Comment;
  const [{ autoFlagReportThreshold }, openReports] = await Promise.all([
    getAdminSettings(),
    Report.countDocuments({ type, targetId, status: { $in: OPEN_STATUSES } }),
  ]);
  if (openReports === 0) {
    await Model.updateOne({ _id: targetId, status: 'REPORTED' }, { $set: { status: 'PUBLISHED' } }, { timestamps: false });
  } else if (autoFlagReportThreshold > 0 && openReports >= autoFlagReportThreshold) {
    await Model.updateOne({ _id: targetId, status: 'PUBLISHED' }, { $set: { status: 'REPORTED' } }, { timestamps: false });
  }
}
