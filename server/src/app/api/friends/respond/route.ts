import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { FriendRequest } from '@/models/FriendRequest';
import { createNotification } from '@/services/notificationService';

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const requesterId = body?.requesterId;
    const action = body?.action;

    if (!requesterId || !mongoose.Types.ObjectId.isValid(requesterId)) {
      return NextResponse.json({ message: 'Mã người gửi không hợp lệ' }, { status: 400 });
    }
    if (action !== 'ACCEPT' && action !== 'REJECT') {
      return NextResponse.json({ message: 'Hành động không hợp lệ' }, { status: 400 });
    }

    await connectDB();

    const requestDoc = await FriendRequest.findOne({
      requesterId,
      recipientId: user!._id,
      status: 'PENDING',
    });

    if (!requestDoc) {
      return NextResponse.json({ message: 'Không tìm thấy lời mời kết bạn' }, { status: 404 });
    }

    if (action === 'ACCEPT') {
      requestDoc.status = 'ACCEPTED';
      await requestDoc.save();
      await createNotification({
        recipientId: requestDoc.requesterId,
        actorId: user!._id,
        type: 'FRIEND_ACCEPTED',
        message: 'đã chấp nhận lời mời kết bạn của bạn',
        targetUrl: `/profile/${user!.username || user!._id}`,
      });
      return NextResponse.json({ status: 'FRIENDS', message: 'Đã chấp nhận lời mời kết bạn' });
    }

    await FriendRequest.deleteOne({ _id: requestDoc._id });
    return NextResponse.json({ status: 'NONE', message: 'Đã từ chối lời mời kết bạn' });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi phản hồi lời mời kết bạn' },
      { status: 500 }
    );
  }
}
