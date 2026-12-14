import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { getAuthUser } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User, IUser } from '@/models/User';
import { Follow } from '@/models/Follow';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const currentAuthUser = await getAuthUser(req);

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '20', 10)));
  const skip = (page - 1) * limit;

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

    const total = await Follow.countDocuments({ followingId: targetUser._id });
    const follows = await Follow.find({ followingId: targetUser._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate<{ followerId: IUser }>('followerId');

    // Check which users currentAuthUser is following
    let currentFollowingIds = new Set<string>();
    if (currentAuthUser) {
      const followerIds = follows.map(f => f.followerId?._id).filter(Boolean);
      const authFollows = await Follow.find({
        followerId: currentAuthUser._id,
        followingId: { $in: followerIds },
      }).select('followingId');
      currentFollowingIds = new Set(authFollows.map(f => f.followingId.toString()));
    }

    const data = follows
      .filter(f => f.followerId && f.followerId.status !== 'LOCKED')
      .map(f => {
        const u = f.followerId;
        const uId = u._id ? u._id.toString() : u.id;
        return {
          id: uId,
          name: u.name,
          username: u.username,
          email: u.email,
          avatar: u.avatar || '',
          cover: u.cover || '',
          bio: u.bio || '',
          location: '',
          role: u.role || 'USER',
          followersCount: u.followersCount || 0,
          followingCount: u.followingCount || 0,
          isFollowing: currentFollowingIds.has(uId),
        };
      });

    return NextResponse.json({
      data,
      meta: {
        page,
        limit,
        total,
        hasMore: skip + data.length < total,
      },
    });
  } catch (error: any) {
    console.error('Error getting followers:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy danh sách người theo dõi' },
      { status: 500 }
    );
  }
}
