import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Notification } from '@/models/Notification';

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();

    const count = await Notification.countDocuments({
      recipientId: user!._id,
      read: false,
    });

    return NextResponse.json({ count });
  } catch (error: any) {
    console.error('Error fetching unread count:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy số lượng thông báo chưa đọc' },
      { status: 500 }
    );
  }
}
