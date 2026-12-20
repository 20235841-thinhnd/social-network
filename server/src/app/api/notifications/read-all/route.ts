import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Notification } from '@/models/Notification';

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();

    const result = await Notification.updateMany(
      { recipientId: user!._id, read: false },
      { $set: { read: true } }
    );

    return NextResponse.json({
      success: true,
      message: 'Đã đánh dấu tất cả thông báo là đã đọc',
      modifiedCount: result.modifiedCount,
    });
  } catch (error: any) {
    console.error('Error marking all notifications as read:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi cập nhật tất cả thông báo' },
      { status: 500 }
    );
  }
}
