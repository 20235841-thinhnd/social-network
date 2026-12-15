import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Broadcast } from '@/models/Broadcast';
import { Notification } from '@/models/Notification';
import { errorMessage, pageResult, parsePaging } from '@/services/adminService';

// GET /api/admin/notifications?page&limit — lịch sử thông báo hệ thống đã phát (kèm số người đã đọc).
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const { page, limit, skip } = parsePaging(searchParams, 50, 200);

  try {
    await connectDB();
    const [broadcasts, total] = await Promise.all([
      Broadcast.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      Broadcast.countDocuments(),
    ]);
    // Số người đã đọc của mỗi lần phát (khớp theo admin + tiêu đề + nội dung + thời điểm tạo).
    const items = await Promise.all(
      broadcasts.map(async broadcast => {
        const from = new Date(broadcast.createdAt.getTime() - 60_000);
        const to = new Date(broadcast.createdAt.getTime() + 60_000);
        const readCount = await Notification.countDocuments({
          actorId: broadcast.adminId,
          title: broadcast.title,
          message: broadcast.content,
          read: true,
          createdAt: { $gte: from, $lte: to },
        });
        return { ...broadcast.toJSON(), readCount };
      })
    );
    return NextResponse.json(pageResult(items, total, page, limit));
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi lấy lịch sử thông báo') }, { status: 500 });
  }
}
