import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Broadcast, broadcastAudiences, type BroadcastAudience } from '@/models/Broadcast';
import { User } from '@/models/User';
import { errorMessage, logAdminAction, notifyUsers } from '@/services/adminService';

const AUDIENCE_LABEL: Record<BroadcastAudience, string> = {
  ALL: 'toàn hệ thống',
  WARNING: 'nhóm tài khoản đang bị cảnh báo',
  USER: 'một người dùng',
};

/**
 * POST /api/admin/notifications/broadcast
 * { title, content, audience?: 'ALL' | 'WARNING' | 'USER', user?: username/email (khi audience = USER),
 *   type?: 'SYSTEM' | 'WARNING' }
 * Tạo Notification cho từng người nhận và lưu lịch sử vào collection broadcasts.
 */
export async function POST(req: NextRequest) {
  const { user: admin, errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    const content = String(body.content || '').trim();
    const audience: BroadcastAudience = body.audience || 'ALL';
    const type: 'SYSTEM' | 'WARNING' = body.type === 'WARNING' ? 'WARNING' : 'SYSTEM';

    if (!title || !content) {
      return NextResponse.json({ message: 'Vui lòng cung cấp tiêu đề và nội dung thông báo' }, { status: 400 });
    }
    if (title.length > 150 || content.length > 2000) {
      return NextResponse.json({ message: 'Tiêu đề tối đa 150 ký tự, nội dung tối đa 2000 ký tự' }, { status: 400 });
    }
    if (!broadcastAudiences.includes(audience)) {
      return NextResponse.json({ message: 'Đối tượng nhận không hợp lệ (ALL, WARNING, USER)' }, { status: 400 });
    }

    await connectDB();
    let filter: Record<string, unknown> = { status: { $ne: 'LOCKED' }, role: 'USER' };
    let targetUser = '';
    if (audience === 'WARNING') filter = { status: 'WARNING', role: 'USER' };
    if (audience === 'USER') {
      targetUser = String(body.user || '').trim().toLowerCase().replace(/^@/, '');
      if (!targetUser) {
        return NextResponse.json({ message: 'Vui lòng nhập username hoặc email người nhận' }, { status: 400 });
      }
      filter = { $or: [{ username: targetUser }, { email: targetUser }] };
    }

    const recipients = await User.find(filter).select('_id');
    if (!recipients.length) {
      return NextResponse.json({ message: 'Không có người nhận phù hợp' }, { status: 404 });
    }
    const recipientsCount = await notifyUsers(admin!, recipients.map(r => r._id), { type, title, message: content });

    const broadcast = await Broadcast.create({
      adminId: admin!._id,
      adminName: admin!.name,
      title,
      content,
      type,
      audience,
      targetUser,
      recipientsCount,
    });
    await logAdminAction(
      admin!,
      'Phát thông báo hệ thống',
      audience === 'USER' ? targetUser : 'ALL_USERS',
      `Tiêu đề: ${title} — gửi ${AUDIENCE_LABEL[audience]} (${recipientsCount} người nhận)`
    );

    return NextResponse.json({
      success: true,
      broadcast: broadcast.toJSON(),
      recipientsCount,
      message: `Đã gửi thông báo đến ${recipientsCount} người dùng`,
    });
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi phát thông báo') }, { status: 500 });
  }
}
