import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { generateToken } from '@/middlewares/auth';
import { isMaintenanceMode, MAINTENANCE_MESSAGE } from '@/models/AdminSetting';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, username, email, password } = body;

    if (!name || !username || !email || !password) {
      return NextResponse.json(
        { message: 'Vui lòng cung cấp đầy đủ họ tên, tên đăng nhập, email và mật khẩu' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { message: 'Mật khẩu phải có độ dài tối thiểu từ 6 ký tự trở lên' },
        { status: 400 }
      );
    }

    await connectDB();
    if (await isMaintenanceMode()) {
      return NextResponse.json({ message: MAINTENANCE_MESSAGE, maintenance: true }, { status: 503 });
    }

    const existingEmail = await User.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return NextResponse.json(
        { message: 'Email này đã được sử dụng bởi một tài khoản khác' },
        { status: 400 }
      );
    }

    const existingUsername = await User.findOne({ username: username.toLowerCase() });
    if (existingUsername) {
      return NextResponse.json(
        { message: 'Tên đăng nhập (username) này đã tồn tại, vui lòng chọn tên khác' },
        { status: 400 }
      );
    }

    const user = await User.create({
      name,
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password,
      role: 'USER',
      status: 'ACTIVE',
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
    });

    const token = generateToken(user);

    return NextResponse.json(
      {
        token,
        user: user.toJSON(),
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Register error:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi hệ thống khi đăng ký tài khoản' },
      { status: 500 }
    );
  }
}
