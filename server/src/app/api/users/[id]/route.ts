import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, getAuthUser } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { Follow } from '@/models/Follow';
import { getFriendshipStatus } from '@/services/friendshipService';
import mongoose from 'mongoose';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user: authUser, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;

  try {
    await connectDB();

    let user;
    if (mongoose.Types.ObjectId.isValid(id)) {
      user = await User.findById(id);
    } else {
      user = await User.findOne({ username: id.toLowerCase() });
    }

    if (!user) {
      return NextResponse.json({ message: 'Không tìm thấy người dùng' }, { status: 404 });
    }

    const userJson = user.toJSON();
    let isFollowing = false;
    let friendshipStatus = 'NONE';
    if (authUser && authUser._id.toString() !== user._id.toString()) {
      const [followRecord, friendStatus] = await Promise.all([
        Follow.findOne({
          followerId: authUser._id,
          followingId: user._id,
        }),
        getFriendshipStatus(authUser._id, user._id),
      ]);
      isFollowing = Boolean(followRecord);
      friendshipStatus = friendStatus;
    }

    return NextResponse.json({
      ...userJson,
      isFollowing,
      friendshipStatus,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy thông tin người dùng' },
      { status: 500 }
    );
  }
}
