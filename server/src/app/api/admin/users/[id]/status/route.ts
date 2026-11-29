import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { ActivityLog } from '@/models/ActivityLog';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user: adminUser, errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;

  try {
    const body = await req.json();
    const { status } = body;

    if (!['ACTIVE', 'WARNING', 'LOCKED'].includes(status)) {
      return NextResponse.json(
        { message: 'Trạng thái không hợp lệ. Chỉ chấp nhận ACTIVE, WARNING, LOCKED' },
        { status: 400 }
      );
    }

    await connectDB();
    const targetUser = await User.findById(id);
    if (!targetUser) {
      return NextResponse.json({ message: 'Người dùng không tồn tại' }, { status: 404 });
    }

    const oldStatus = targetUser.status;
    targetUser.status = status;
    await targetUser.save();

    // Log admin action
    const actionLabel =
      status === 'LOCKED'
        ? 'Khóa tài khoản'
        : status === 'ACTIVE'
        ? 'Mở khóa tài khoản'
        : 'Cảnh báo tài khoản';

    await ActivityLog.create({
      adminId: adminUser!.id,
      adminName: adminUser!.name,
      action: actionLabel,
      target: targetUser.id,
      detail: `${actionLabel} [${targetUser.username}] từ ${oldStatus} sang ${status}`,
    });

    return NextResponse.json({
      success: true,
      user: targetUser.toJSON(),
      message: `${actionLabel} thành công`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi cập nhật trạng thái người dùng' },
      { status: 500 }
    );
  }
}
