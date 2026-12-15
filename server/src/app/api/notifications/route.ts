import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Notification } from '@/models/Notification';
import { formatNotification } from '@/services/notificationService';

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '20', 10)));
  const skip = (page - 1) * limit;

  try {
    await connectDB();

    const total = await Notification.countDocuments({ recipientId: user!._id });
    const rawNotifications = await Notification.find({ recipientId: user!._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actorId', 'name username avatar');

    const data = rawNotifications.map(formatNotification);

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
    console.error('Error fetching notifications:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi tải danh sách thông báo' },
      { status: 500 }
    );
  }
}
