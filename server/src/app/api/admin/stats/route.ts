import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { Report } from '@/models/Report';
import { Post } from '@/models/Post';
import { Comment } from '@/models/Comment';
import { PostLike } from '@/models/ContentLike';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();

    const [usersCount, lockedUsersCount, pendingReportsCount, postsCount, commentsCount, likesCount] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: 'LOCKED' }),
      Report.countDocuments({ status: 'PENDING' }),
      Post.countDocuments(),
      Comment.countDocuments(),
      PostLike.countDocuments(),
    ]);

    const stats = {
      usersCount,
      postsCount,
      commentsCount,
      likesCount,
      pendingReportsCount,
      lockedUsersCount,
      growth: [
        { day: 'T2', users: 18, posts: 84 },
        { day: 'T3', users: 24, posts: 92 },
        { day: 'T4', users: 30, posts: 110 },
        { day: 'T5', users: 28, posts: 104 },
        { day: 'T6', users: 35, posts: 125 },
        { day: 'T7', users: 42, posts: 140 },
        { day: 'CN', users: 48, posts: 160 },
      ],
    };

    return NextResponse.json(stats);
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi thống kê số liệu Admin' },
      { status: 500 }
    );
  }
}
