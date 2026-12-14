import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { FollowRequest } from '@/models/FollowRequest';

async function rejectRequest(req: NextRequest, id: string) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: 'Mã yêu cầu không hợp lệ' }, { status: 400 });
  }

  try {
    await connectDB();

    const deleted = await FollowRequest.findOneAndDelete({
      recipientId: user!._id,
      $or: [{ _id: id }, { requesterId: id }],
    });

    if (!deleted) {
      return NextResponse.json({ message: 'Không tìm thấy yêu cầu theo dõi' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Đã từ chối yêu cầu theo dõi',
    });
  } catch (error: any) {
    console.error('Error rejecting follow request:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi từ chối yêu cầu theo dõi' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return rejectRequest(req, id);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return rejectRequest(req, id);
}
