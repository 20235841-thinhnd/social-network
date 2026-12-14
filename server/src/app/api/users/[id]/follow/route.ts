import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { Follow } from '@/models/Follow';
import { FollowRequest } from '@/models/FollowRequest';
import { createNotification } from '@/services/notificationService';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;

  try {
    await connectDB();

    let targetUser;
    if (mongoose.Types.ObjectId.isValid(id)) {
      targetUser = await User.findById(id);
    } else {
      targetUser = await User.findOne({ username: id.toLowerCase() });
    }

    if (!targetUser) {
      return NextResponse.json({ message: 'Không tìm thấy người dùng' }, { status: 404 });
    }

    if (targetUser._id.toString() === user!._id.toString()) {
      return NextResponse.json(
        { message: 'Bạn không thể tự theo dõi chính mình' },
        { status: 400 }
      );
    }

    if (targetUser.status === 'LOCKED') {
      return NextResponse.json(
        { message: 'Tài khoản người dùng này đang bị khóa' },
        { status: 400 }
      );
    }

    const existingFollow = await Follow.findOne({
      followerId: user!._id,
      followingId: targetUser._id,
    });

    if (existingFollow) {
      // Unfollow
      await Follow.deleteOne({ _id: existingFollow._id });

      const updatedUser = await User.findByIdAndUpdate(
        user!._id,
        { $inc: { followingCount: -1 } },
        { new: true }
      );
      if (updatedUser && updatedUser.followingCount < 0) {
        await User.findByIdAndUpdate(user!._id, { $set: { followingCount: 0 } });
      }

      const updatedTarget = await User.findByIdAndUpdate(
        targetUser._id,
        { $inc: { followersCount: -1 } },
        { new: true }
      );
      if (updatedTarget && updatedTarget.followersCount < 0) {
        await User.findByIdAndUpdate(targetUser._id, { $set: { followersCount: 0 } });
      }

      return NextResponse.json({
        isFollowing: false,
        followRequestPending: false,
        followersCount: Math.max(0, updatedTarget?.followersCount ?? 0),
        message: 'Đã hủy theo dõi người dùng',
      });
    }

    const existingRequest = await FollowRequest.findOne({
      requesterId: user!._id,
      recipientId: targetUser._id,
    });

    if (existingRequest) {
      await FollowRequest.deleteOne({ _id: existingRequest._id });
      return NextResponse.json({
        isFollowing: false,
        followRequestPending: false,
        followersCount: Math.max(0, targetUser.followersCount ?? 0),
        message: 'Đã hủy yêu cầu theo dõi',
      });
    }

    if (targetUser.isPrivate) {
      await FollowRequest.create({
        requesterId: user!._id,
        recipientId: targetUser._id,
      });

      await createNotification({
        recipientId: targetUser._id,
        actorId: user!._id,
        type: 'FOLLOW_REQUEST',
        message: 'đã gửi yêu cầu theo dõi bạn',
        targetUrl: '/notifications',
      });

      return NextResponse.json({
        isFollowing: false,
        followRequestPending: true,
        followersCount: Math.max(0, targetUser.followersCount ?? 0),
        message: 'Đã gửi yêu cầu theo dõi',
      });
    }

    // Follow trực tiếp đối với tài khoản công khai
    await Follow.create({
      followerId: user!._id,
      followingId: targetUser._id,
    });

    await User.findByIdAndUpdate(user!._id, { $inc: { followingCount: 1 } });
    const updatedTarget = await User.findByIdAndUpdate(
      targetUser._id,
      { $inc: { followersCount: 1 } },
      { new: true }
    );

    await createNotification({
      recipientId: targetUser._id,
      actorId: user!._id,
      type: 'NEW_FOLLOWER',
      message: 'đã bắt đầu theo dõi bạn',
      targetUrl: `/profile/${user!.username || user!._id}`,
    });

    return NextResponse.json({
      isFollowing: true,
      followRequestPending: false,
      followersCount: updatedTarget?.followersCount ?? 1,
      message: 'Đã theo dõi người dùng thành công',
    });
  } catch (error: any) {
    console.error('Error toggling follow:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi xử lý theo dõi người dùng' },
      { status: 500 }
    );
  }
}
