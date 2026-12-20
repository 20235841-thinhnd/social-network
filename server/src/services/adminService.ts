import mongoose from 'mongoose';
import { ActivityLog, ActivityTargetType } from '@/models/ActivityLog';
import { Notification, NotificationType } from '@/models/Notification';
import type { IUser } from '@/models/User';
import { emitNotification } from '@/realtime/emitter';
import { formatNotification } from './notificationService';

// Tiện ích dùng chung cho các API /api/admin/*.

export function parsePaging(searchParams: URLSearchParams, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(searchParams.get('limit') || `${defaultLimit}`) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export const pageResult = <T>(items: T[], total: number, page: number, limit: number) => ({
  items,
  total,
  page,
  pages: Math.ceil(total / limit) || 1,
});

/** Chuỗi tìm kiếm người dùng nhập -> RegExp an toàn (escape ký tự đặc biệt). */
export function searchRegex(q: string | null) {
  const text = (q || '').trim().slice(0, 100);
  return text ? new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
}

export const isObjectId = (id: string) => mongoose.Types.ObjectId.isValid(id);

/** Lọc theo enum: bỏ qua 'ALL' / 'Tất cả' / rỗng, trả về null nếu giá trị không hợp lệ. */
export function enumFilter<T extends string>(value: string | null, allowed: readonly T[]): T | undefined | null {
  if (!value || value === 'ALL' || value === 'Tất cả') return undefined;
  const upper = value.toUpperCase() as T;
  return allowed.includes(upper) ? upper : null;
}

export async function logAdminAction(
  admin: IUser,
  action: string,
  target: string,
  detail: string,
  targetType: ActivityTargetType = 'SYSTEM'
) {
  await ActivityLog.create({
    adminId: admin.id,
    adminName: admin.name,
    action,
    target,
    targetType,
    detail,
  });
}

/** Gửi cùng một thông báo (SYSTEM / WARNING) đến nhiều người dùng, trả về số bản ghi tạo ra. */
export async function notifyUsers(
  admin: IUser,
  recipientIds: (string | mongoose.Types.ObjectId)[],
  { type, title, message, targetUrl = '/notifications' }: { type: NotificationType; title: string; message: string; targetUrl?: string }
) {
  const recipients = recipientIds.filter(id => String(id) !== String(admin.id));
  if (!recipients.length) return 0;
  const docs = recipients.map(id => ({
    recipientId: new mongoose.Types.ObjectId(String(id)),
    actorId: admin._id,
    type,
    title,
    message,
    targetUrl,
    read: false,
  }));
  const created = await Notification.insertMany(docs, { ordered: false });
  for (const item of created) {
    emitNotification(
      item.recipientId.toString(),
      formatNotification({
        ...item.toObject(),
        _id: item._id,
        actorId: {
          _id: admin._id,
          name: admin.name,
          username: admin.username,
          avatar: admin.avatar || '',
        },
      })
    );
  }
  return created.length;
}

export const USER_STATUS_ACTION: Record<IUser['status'], string> = {
  LOCKED: 'Khóa tài khoản',
  ACTIVE: 'Mở khóa tài khoản',
  WARNING: 'Cảnh báo tài khoản',
};

/**
 * Đổi trạng thái tài khoản (ACTIVE / WARNING / LOCKED): lưu lý do, ghi nhật ký và gửi thông báo
 * cảnh báo cho người dùng khi bị cảnh báo. Ném Error có `status` khi thao tác không hợp lệ.
 */
export async function applyUserStatus(admin: IUser, target: IUser, status: IUser['status'], reason = '') {
  if (String(target._id) === String(admin._id)) {
    throw Object.assign(new Error('Bạn không thể tự thay đổi trạng thái tài khoản của mình'), { status: 400 });
  }
  if (target.role === 'ADMIN' && status !== 'ACTIVE') {
    throw Object.assign(new Error('Không thể khóa hoặc cảnh báo tài khoản quản trị viên khác'), { status: 400 });
  }
  const oldStatus = target.status;
  target.status = status;
  target.statusReason = reason;
  target.statusUpdatedAt = new Date();
  await target.save();

  const action = USER_STATUS_ACTION[status];
  await logAdminAction(
    admin,
    action,
    target.id,
    `${action} [${target.username}] từ ${oldStatus} sang ${status}${reason ? ` — Lý do: ${reason}` : ''}`,
    'USER'
  );
  if (status === 'WARNING') {
    await notifyUsers(admin, [target._id], {
      type: 'WARNING',
      title: 'Tài khoản của bạn nhận cảnh báo',
      message: reason
        ? `Quản trị viên đã cảnh báo tài khoản của bạn: ${reason}`
        : 'Tài khoản của bạn đã nhận cảnh báo do vi phạm tiêu chuẩn cộng đồng.',
    });
  }
  if (status === 'ACTIVE' && oldStatus !== 'ACTIVE') {
    await notifyUsers(admin, [target._id], {
      type: 'SYSTEM',
      title: oldStatus === 'LOCKED' ? 'Tài khoản đã được mở khóa' : 'Cảnh báo đã được gỡ',
      message:
        oldStatus === 'LOCKED'
          ? 'Tài khoản của bạn đã được quản trị viên mở khóa. Vui lòng tuân thủ tiêu chuẩn cộng đồng.'
          : 'Quản trị viên đã gỡ cảnh báo khỏi tài khoản của bạn.',
    });
  }
  return action;
}

export const httpStatusOf = (error: unknown) =>
  typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : 500;

export const errorMessage =(error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;
