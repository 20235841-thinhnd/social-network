import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { applyUserStatus, errorMessage, httpStatusOf, isObjectId } from '@/services/adminService';

// PATCH /api/admin/users/:id/status { status: ACTIVE | WARNING | LOCKED, reason? }
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user: adminUser, errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isObjectId(id)) {
    return NextResponse.json({ message: 'ID người dùng không hợp lệ' }, { status: 400 });
  }

  try {
    const body = await req.json();
    const { status } = body;
    const reason = String(body.reason || '').trim().slice(0, 500);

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

    const actionLabel = await applyUserStatus(adminUser!, targetUser, status, reason);

    return NextResponse.json({
      success: true,
      user: targetUser.toJSON(),
      message: `${actionLabel} thành công`,
    });
  } catch (error) {
    return NextResponse.json(
      { message: errorMessage(error, 'Lỗi khi cập nhật trạng thái người dùng') },
      { status: httpStatusOf(error) }
    );
  }
}
