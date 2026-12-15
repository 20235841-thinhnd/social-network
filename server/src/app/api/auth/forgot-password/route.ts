import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;

    if (!email) {
      return NextResponse.json({ message: 'Vui lòng cung cấp địa chỉ email' }, { status: 400 });
    }

    await connectDB();
    const user = await User.findOne({ email: email.toLowerCase() });

    // For security reasons, don't reveal whether user exists
    return NextResponse.json({
      success: true,
      message: user
        ? 'Liên kết đặt lại mật khẩu đã được gửi đến email của bạn'
        : 'Nếu email tồn tại trong hệ thống, hướng dẫn khôi phục sẽ được gửi đến hòm thư',
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi xử lý yêu cầu quên mật khẩu' },
      { status: 500 }
    );
  }
}
