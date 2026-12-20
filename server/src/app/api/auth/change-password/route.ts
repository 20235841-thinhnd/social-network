import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { User } from '@/models/User';

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { message: 'Vui lòng cung cấp mật khẩu hiện tại và mật khẩu mới' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: 'Mật khẩu mới phải có tối thiểu 6 ký tự trở lên' },
        { status: 400 }
      );
    }

    const fullUser = await User.findById(user.id).select('+password');
    if (!fullUser) {
      return NextResponse.json({ message: 'Người dùng không tồn tại' }, { status: 404 });
    }

    const isMatch = await fullUser.comparePassword(currentPassword);
    if (!isMatch) {
      return NextResponse.json(
        { message: 'Mật khẩu hiện tại không chính xác' },
        { status: 400 }
      );
    }

    fullUser.password = newPassword;
    await fullUser.save();

    return NextResponse.json({
      success: true,
      message: 'Đổi mật khẩu thành công',
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi đổi mật khẩu' },
      { status: 500 }
    );
  }
}
