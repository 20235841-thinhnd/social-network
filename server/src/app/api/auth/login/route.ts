import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { generateToken } from '@/middlewares/auth';
import { isMaintenanceMode, MAINTENANCE_MESSAGE } from '@/models/AdminSetting';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { message: 'Vui lòng nhập email/tên đăng nhập và mật khẩu' },
        { status: 400 }
      );
    }

    await connectDB();

    const normalizedEmailOrUsername = email.toLowerCase().trim();
    const user = await User.findOne({
      $or: [
        { email: normalizedEmailOrUsername },
        { username: normalizedEmailOrUsername },
      ],
    }).select('+password');

    if (!user) {
      return NextResponse.json(
        { message: 'Tài khoản không tồn tại hoặc thông tin đăng nhập không chính xác' },
        { status: 401 }
      );
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return NextResponse.json(
        { message: 'Mật khẩu không chính xác' },
        { status: 401 }
      );
    }

    if (user.status === 'LOCKED') {
      return NextResponse.json(
        { message: 'Tài khoản của bạn đã bị quản trị viên khóa do vi phạm tiêu chuẩn cộng đồng' },
        { status: 403 }
      );
    }

    if (user.role !== 'ADMIN' && (await isMaintenanceMode())) {
      return NextResponse.json({ message: MAINTENANCE_MESSAGE, maintenance: true }, { status: 503 });
    }

    // Phục vụ Admin: ghi nhận lần đăng nhập gần nhất.
    user.lastLoginAt = new Date();
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: user.lastLoginAt } }, { timestamps: false });

    const token = generateToken(user);

    return NextResponse.json({
      token,
      user: user.toJSON(),
    });
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi hệ thống khi đăng nhập' },
      { status: 500 }
    );
  }
}
