import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { FriendRequest } from '@/models/FriendRequest';
import { User } from '@/models/User';
import { createNotification } from '@/services/notificationService';

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const recipientId = body?.recipientId;
    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return NextResponse.json({ message: 'Mã người nhận không hợp lệ' }, { status: 400 });
    }

    if (recipientId.toString() === user!._id.toString()) {
      return NextResponse.json(
        { message: 'Bạn không thể gửi lời mời kết bạn cho chính mình' },
        { status: 400 }
      );
    }

    await connectDB();

    const recipient = await User.findById(recipientId);
    if (!recipient || recipient.status === 'LOCKED') {
      return NextResponse.json(
        { message: 'Không tìm thấy người dùng hoặc tài khoản đã bị khóa' },
        { status: 404 }
      );
    }

    const existing = await FriendRequest.findOne({
      $or: [
        { requesterId: user!._id, recipientId: recipient._id },
        { requesterId: recipient._id, recipientId: user!._id },
      ],
    });

    if (existing) {
      if (existing.status === 'ACCEPTED') {
        return NextResponse.json({ status: 'FRIENDS', message: 'Hai bạn đã là bạn bè' });
      }
      if (existing.requesterId.toString() === recipient._id.toString()) {
        // Đối phương đã gửi lời mời trước -> tự động chấp nhận
        existing.status = 'ACCEPTED';
        await existing.save();
        await createNotification({
          recipientId: recipient._id,
          actorId: user!._id,
          type: 'FRIEND_ACCEPTED',
          message: 'đã chấp nhận lời mời kết bạn của bạn',
          targetUrl: `/profile/${user!.username || user!._id}`,
        });
        return NextResponse.json({ status: 'FRIENDS', message: 'Đã trở thành bạn bè' });
      }
      return NextResponse.json({ status: 'PENDING_SENT', message: 'Đã gửi lời mời kết bạn' });
    }

    await FriendRequest.create({
      requesterId: user!._id,
      recipientId: recipient._id,
      status: 'PENDING',
    });

    await createNotification({
      recipientId: recipient._id,
      actorId: user!._id,
      type: 'FRIEND_REQUEST',
      message: 'đã gửi cho bạn lời mời kết bạn',
      targetUrl: '/friends',
    });

    return NextResponse.json({ status: 'PENDING_SENT', message: 'Đã gửi lời mời kết bạn' });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi gửi lời mời kết bạn' },
      { status: 500 }
    );
  }
}
