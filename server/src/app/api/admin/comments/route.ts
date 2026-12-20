import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Comment } from '@/models/Comment';
import { contentStatuses } from '@/models/Post';
import { enumFilter, errorMessage, pageResult, parsePaging } from '@/services/adminService';
import { contentSearchFilter, formatAdminComment, populateAdminComment } from '@/services/adminModeration';

// GET /api/admin/comments?page&limit&q&status — danh sách bình luận để kiểm duyệt.
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const { page, limit, skip } = parsePaging(searchParams);
  const status = enumFilter(searchParams.get('status'), contentStatuses);
  if (status === null) {
    return NextResponse.json({ message: 'Trạng thái không hợp lệ (PUBLISHED, REPORTED, HIDDEN)' }, { status: 400 });
  }

  try {
    await connectDB();
    const filter: Record<string, unknown> = { ...(await contentSearchFilter(searchParams.get('q'))) };
    if (status) filter.status = status;
    if (searchParams.get('aiFlagged') === 'true') filter.aiFlagged = true;

    const [comments, total] = await Promise.all([
      populateAdminComment(Comment.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit)).lean(),
      Comment.countDocuments(filter),
    ]);
    return NextResponse.json(pageResult(comments.map(formatAdminComment), total, page, limit));
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi lấy danh sách bình luận') }, { status: 500 });
  }
}
