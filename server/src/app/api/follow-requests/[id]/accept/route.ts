import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { FollowRequest } from '@/models/FollowRequest';
import { approveFollowRequestEdge } from '@/services/followService';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: 'Mã yêu cầu không hợp lệ' }, { status: 400 });
  }

  try {
    await connectDB();

    const request = await FollowRequest.findOne({
      recipientId: user!._id,
      $or: [{ _id: id }, { requesterId: id }],
    });

    if (!request) {
      return NextResponse.json({ message: 'Không tìm thấy yêu cầu theo dõi' }, { status: 404 });
    }

    const result = await approveFollowRequestEdge(request.requesterId, user!._id);

    return NextResponse.json({
      success: true,
      followersCount: result.followersCount,
      message: 'Đã chấp nhận yêu cầu theo dõi',
    });
  } catch (error: any) {
    console.error('Error accepting follow request:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi chấp nhận yêu cầu theo dõi' },
      { status: 500 }
    );
  }
}
