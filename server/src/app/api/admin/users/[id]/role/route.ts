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
    const { role } = body;

    const normalizedRole = role?.toUpperCase();
    if (!['USER', 'ADMIN'].includes(normalizedRole)) {
      return NextResponse.json(
        { message: 'Vai trò (role) không hợp lệ. Chỉ chấp nhận USER hoặc ADMIN' },
        { status: 400 }
      );
    }

    if (id === adminUser!.id) {
      return NextResponse.json(
        { message: 'Bạn không thể tự thay đổi quyền của chính mình' },
        { status: 400 }
      );
    }

    await connectDB();
    const targetUser = await User.findById(id);
    if (!targetUser) {
      return NextResponse.json({ message: 'Người dùng không tồn tại' }, { status: 404 });
    }

    if (normalizedRole === 'ADMIN' && targetUser.status === 'LOCKED') {
      return NextResponse.json(
        { message: 'Không thể cấp quyền Admin cho tài khoản đang bị khóa. Hãy mở khóa trước.' },
        { status: 400 }
      );
    }

    const oldRole = targetUser.role;
    targetUser.role = normalizedRole;
    await targetUser.save();

    await ActivityLog.create({
      adminId: adminUser!.id,
      adminName: adminUser!.name,
      action: 'Phân quyền tài khoản',
      target: targetUser.id,
      targetType: 'USER',
      detail: `Thay đổi quyền [${targetUser.username}] từ ${oldRole} sang ${normalizedRole}`,
    });

    return NextResponse.json({
      success: true,
      user: targetUser.toJSON(),
      message: 'Cập nhật phân quyền thành công',
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi cập nhật phân quyền người dùng' },
      { status: 500 }
    );
  }
}
