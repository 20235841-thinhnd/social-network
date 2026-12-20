import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { Report } from '@/models/Report';
import { Post } from '@/models/Post';
import { Comment } from '@/models/Comment';
import { PostLike } from '@/models/ContentLike';
import { errorMessage } from '@/services/adminService';

const TIMEZONE = 'Asia/Ho_Chi_Minh';
const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Đếm số document tạo mới theo từng ngày (theo giờ Việt Nam) kể từ `since`. */
async function countPerDay(model: any, since: Date) {
  const rows: { _id: string; count: number }[] = await model.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TIMEZONE } }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map(row => [row._id, row.count]));
}

const countBy = async (model: any, field: string) => {
  const rows: { _id: string; count: number }[] = await model.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map(row => [row._id, row.count]));
};

// GET /api/admin/stats?days=7 — số liệu tổng quan + tăng trưởng theo ngày (1–90 ngày).
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const days = Math.min(90, Math.max(1, parseInt(new URL(req.url).searchParams.get('days') || '7') || 7));

  try {
    await connectDB();

    // Mốc 00:00 (giờ VN) của ngày đầu tiên trong khoảng.
    const dayKey = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: TIMEZONE });
    const todayStart = new Date(`${dayKey(new Date())}T00:00:00+07:00`);
    const since = new Date(todayStart.getTime() - (days - 1) * 86_400_000);

    const [
      usersCount,
      lockedUsersCount,
      warningUsersCount,
      pendingReportsCount,
      postsCount,
      commentsCount,
      likesCount,
      usersPerDay,
      postsPerDay,
      reportsByStatus,
      reportsByType,
      postsByStatus,
      commentsByStatus,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: 'LOCKED' }),
      User.countDocuments({ status: 'WARNING' }),
      Report.countDocuments({ status: 'PENDING' }),
      Post.countDocuments(),
      Comment.countDocuments(),
      PostLike.countDocuments(),
      countPerDay(User, since),
      countPerDay(Post, since),
      countBy(Report, 'status'),
      countBy(Report, 'type'),
      countBy(Post, 'status'),
      countBy(Comment, 'status'),
    ]);

    const growth = Array.from({ length: days }, (_, index) => {
      const date = new Date(since.getTime() + index * 86_400_000);
      const key = dayKey(date);
      const weekday = new Date(`${key}T12:00:00+07:00`).getUTCDay();
      return {
        date: key,
        day: days <= 7 ? WEEKDAY[weekday] : `${key.slice(8, 10)}/${key.slice(5, 7)}`,
        users: usersPerDay.get(key) || 0,
        posts: postsPerDay.get(key) || 0,
      };
    });

    return NextResponse.json({
      usersCount,
      postsCount,
      commentsCount,
      likesCount,
      pendingReportsCount,
      lockedUsersCount,
      warningUsersCount,
      hiddenPostsCount: postsByStatus.HIDDEN || 0,
      hiddenCommentsCount: commentsByStatus.HIDDEN || 0,
      newUsersInRange: growth.reduce((sum, d) => sum + d.users, 0),
      newPostsInRange: growth.reduce((sum, d) => sum + d.posts, 0),
      days,
      growth,
      reportsByStatus,
      reportsByType,
      postsByStatus,
      commentsByStatus,
    });
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi thống kê số liệu Admin') }, { status: 500 });
  }
}
