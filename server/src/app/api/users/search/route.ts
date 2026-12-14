import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Follow } from '@/models/Follow';
import { User } from '@/models/User';
import { getFriendshipStatusMap } from '@/services/friendshipService';

export async function GET(req: NextRequest) {
  const { user: authUser, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';

  try {
    await connectDB();
    const filter: any = { status: { $ne: 'LOCKED' } };

    if (q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ name: regex }, { username: regex }, { email: regex }];
    }

    const users = await User.find(filter).limit(30).sort({ createdAt: -1 });
    const userIds = users.map(u => u._id);
    const [follows, friendshipMap] = await Promise.all([
      Follow.find({
        followerId: authUser!._id,
        followingId: { $in: userIds },
      }).select('followingId'),
      getFriendshipStatusMap(authUser!._id, userIds),
    ]);
    const followingSet = new Set(follows.map(f => f.followingId.toString()));

    return NextResponse.json(
      users.map(u => {
        const uid = u._id.toString();
        return {
          ...u.toJSON(),
          isFollowing: followingSet.has(uid),
          friendshipStatus: friendshipMap.get(uid) ?? 'NONE',
        };
      })
    );
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi tìm kiếm người dùng' },
      { status: 500 }
    );
  }
}
