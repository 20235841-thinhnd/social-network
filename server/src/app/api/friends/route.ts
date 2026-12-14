import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { FriendRequest } from '@/models/FriendRequest';
import { Follow } from '@/models/Follow';
import { IUser } from '@/models/User';

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();

    const friendships = await FriendRequest.find({
      status: 'ACCEPTED',
      $or: [{ requesterId: user!._id }, { recipientId: user!._id }],
    })
      .sort({ updatedAt: -1 })
      .populate<{ requesterId: IUser; recipientId: IUser }>('requesterId recipientId');

    const friendUsers = friendships
      .map(f =>
        f.requesterId?._id?.toString() === user!._id.toString() ? f.recipientId : f.requesterId
      )
      .filter((u): u is IUser => Boolean(u && u.status !== 'LOCKED'));

    const friendIds = friendUsers.map(u => u._id);
    const follows = await Follow.find({
      followerId: user!._id,
      followingId: { $in: friendIds },
    }).select('followingId');
    const followingSet = new Set(follows.map(f => f.followingId.toString()));

    return NextResponse.json(
      friendUsers.map(u => ({
        ...u.toJSON(),
        isFollowing: followingSet.has(u._id.toString()),
        friendshipStatus: 'FRIENDS' as const,
      }))
    );
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy danh sách bạn bè' },
      { status: 500 }
    );
  }
}
