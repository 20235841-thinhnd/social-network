import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { ActivityLog } from '@/models/ActivityLog';

export async function POST(req: NextRequest) {
  const { user: adminUser, errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const { title, content } = body;

    if (!title || !content) {
      return NextResponse.json(
        { message: 'Vui lòng cung cấp tiêu đề và nội dung thông báo' },
        { status: 400 }
      );
    }

    await connectDB();

    await ActivityLog.create({
      adminId: adminUser!.id,
      adminName: adminUser!.name,
      action: 'Phát thông báo hệ thống',
      target: 'ALL_USERS',
      detail: `Tiêu đề: ${title}`,
    });

    return NextResponse.json({
      success: true,
      message: 'Đã phát sóng thông báo hệ thống đến tất cả người dùng',
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi phát thông báo' },
      { status: 500 }
    );
  }
}
