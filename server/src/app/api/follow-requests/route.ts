import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { FollowRequest } from '@/models/FollowRequest';
import type { IUser } from '@/models/User';
import { getViewerRelationSets, serializeUserWithRelation } from '@/services/followService';

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();

    const requests = await FollowRequest.find({ recipientId: user!._id })
      .sort({ createdAt: -1 })
      .populate<{ requesterId: IUser }>('requesterId');

    const requesters = requests
      .map(r => r.requesterId)
      .filter((u): u is IUser => Boolean(u && u.status !== 'LOCKED'));

    const { followingIds, pendingRequestIds } = await getViewerRelationSets(
      user!._id,
      requesters.map(r => r._id)
    );

    const data = requests
      .filter(r => r.requesterId && r.requesterId.status !== 'LOCKED')
      .map(r => ({
        id: r._id.toString(),
        requester: serializeUserWithRelation(r.requesterId, followingIds, pendingRequestIds),
        createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
      }));

    return NextResponse.json({ data });
  } catch (error: any) {
    console.error('Error listing follow requests:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi tải yêu cầu theo dõi' },
      { status: 500 }
    );
  }
}
