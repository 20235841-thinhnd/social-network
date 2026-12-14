import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { getAuthUser } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User, IUser } from '@/models/User';
import { Follow } from '@/models/Follow';
import { getViewerRelationSets, serializeUserWithRelation } from '@/services/followService';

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

    if (targetUser.isPrivate) {
      const isSelf = currentAuthUser && currentAuthUser._id.toString() === targetUser._id.toString();
      const isFollower =
        currentAuthUser &&
        Boolean(
          await Follow.exists({
            followerId: currentAuthUser._id,
            followingId: targetUser._id,
          })
        );
      if (!isSelf && !isFollower) {
        return NextResponse.json(
          { message: 'Tài khoản này đang ở chế độ riêng tư' },
          { status: 403 }
        );
      }
    }

    const total = await Follow.countDocuments({ followingId: targetUser._id });
    const follows = await Follow.find({ followingId: targetUser._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate<{ followerId: IUser }>('followerId');

    const followers = follows
      .filter(f => f.followerId && f.followerId.status !== 'LOCKED')
      .map(f => f.followerId);

    const { followingIds, pendingRequestIds } = await getViewerRelationSets(
      currentAuthUser?._id,
      followers.map(u => u._id)
    );

    const data = followers.map(u =>
      serializeUserWithRelation(u, followingIds, pendingRequestIds)
    );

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
