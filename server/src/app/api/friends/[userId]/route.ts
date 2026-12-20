import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { FriendRequest } from '@/models/FriendRequest';
import { createNotification } from '@/services/notificationService';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { userId } = await params;
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return NextResponse.json({ message: 'Mã người dùng không hợp lệ' }, { status: 400 });
  }

  try {
    await connectDB();
    const existing = await FriendRequest.find({
      $or: [
        { requesterId: user!._id, recipientId: userId },
        { requesterId: userId, recipientId: user!._id },
      ],
    }).select('status');

    const wasFriends = existing.some(doc => doc.status === 'ACCEPTED');

    await FriendRequest.deleteMany({
      $or: [
        { requesterId: user!._id, recipientId: userId },
        { requesterId: userId, recipientId: user!._id },
      ],
    });

    if (wasFriends) {
      await createNotification({
        recipientId: userId,
        actorId: user!._id,
        type: 'FRIEND_REMOVED',
        message: 'đã hủy kết bạn với bạn',
        targetUrl: '/friends',
      });
    }

    return NextResponse.json({ status: 'NONE', message: 'Đã hủy kết bạn / lời mời' });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi hủy kết bạn' },
      { status: 500 }
    );
  }
}
