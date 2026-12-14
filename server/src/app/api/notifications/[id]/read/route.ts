import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Notification } from '@/models/Notification';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: 'Mã thông báo không hợp lệ' }, { status: 400 });
  }

  try {
    await connectDB();

    const updated = await Notification.findOneAndUpdate(
      { _id: id, recipientId: user!._id },
      { $set: { read: true } },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { message: 'Không tìm thấy thông báo hoặc bạn không có quyền cập nhật' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Đã đánh dấu thông báo là đã đọc',
      notificationId: id,
    });
  } catch (error: any) {
    console.error('Error marking notification as read:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi cập nhật trạng thái thông báo' },
      { status: 500 }
    );
  }
}
