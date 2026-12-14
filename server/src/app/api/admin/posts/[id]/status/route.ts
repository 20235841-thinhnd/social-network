import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { contentStatuses } from '@/models/Post';
import { errorMessage, isObjectId } from '@/services/adminService';
import { moderateContent, type ContentStatus } from '@/services/adminModeration';

// PATCH /api/admin/posts/:id/status { status: PUBLISHED | REPORTED | HIDDEN, reason? }
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user: admin, errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ message: 'ID bài viết không hợp lệ' }, { status: 400 });

  try {
    const { status, reason } = await req.json();
    if (!contentStatuses.includes(status)) {
      return NextResponse.json({ message: 'Trạng thái không hợp lệ (PUBLISHED, REPORTED, HIDDEN)' }, { status: 400 });
    }
    await connectDB();
    const post = await moderateContent(admin!, 'POST', id, status as ContentStatus, String(reason || '').trim().slice(0, 500));
    if (!post) return NextResponse.json({ message: 'Không tìm thấy bài viết' }, { status: 404 });
    return NextResponse.json({ success: true, post, message: 'Cập nhật trạng thái bài viết thành công' });
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi kiểm duyệt bài viết') }, { status: 500 });
  }
}
