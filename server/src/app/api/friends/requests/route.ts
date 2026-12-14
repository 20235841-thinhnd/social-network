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

    const [incomingDocs, outgoingDocs] = await Promise.all([
      FriendRequest.find({ recipientId: user!._id, status: 'PENDING' })
        .sort({ createdAt: -1 })
        .populate<{ requesterId: IUser }>('requesterId'),
      FriendRequest.find({ requesterId: user!._id, status: 'PENDING' })
        .sort({ createdAt: -1 })
        .populate<{ recipientId: IUser }>('recipientId'),
    ]);

    const allUserIds = [
      ...incomingDocs.map(d => d.requesterId?._id).filter(Boolean),
      ...outgoingDocs.map(d => d.recipientId?._id).filter(Boolean),
    ];

    const follows = await Follow.find({
      followerId: user!._id,
      followingId: { $in: allUserIds },
    }).select('followingId');
    const followingSet = new Set(follows.map(f => f.followingId.toString()));

    const incoming = incomingDocs
      .filter(d => d.requesterId && d.requesterId.status !== 'LOCKED')
      .map(d => ({
        id: d._id.toString(),
        createdAt: d.createdAt,
        user: {
          ...d.requesterId.toJSON(),
          isFollowing: followingSet.has(d.requesterId._id.toString()),
          friendshipStatus: 'PENDING_RECEIVED' as const,
        },
      }));

    const outgoing = outgoingDocs
      .filter(d => d.recipientId && d.recipientId.status !== 'LOCKED')
      .map(d => ({
        id: d._id.toString(),
        createdAt: d.createdAt,
        user: {
          ...d.recipientId.toJSON(),
          isFollowing: followingSet.has(d.recipientId._id.toString()),
          friendshipStatus: 'PENDING_SENT' as const,
        },
      }));

    return NextResponse.json({ incoming, outgoing });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy danh sách lời mời kết bạn' },
      { status: 500 }
    );
  }
}
