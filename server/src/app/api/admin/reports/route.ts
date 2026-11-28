import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Report } from '@/models/Report';

// GET: Admin lấy danh sách báo cáo
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');

  try {
    await connectDB();
    const filter: any = {};
    if (status && status !== 'ALL' && status !== 'Tất cả') {
      filter.status = status;
    }

    const reports = await Report.find(filter)
      .populate('reporterId', 'name username avatar')
      .sort({ createdAt: -1 })
      .limit(50);

    return NextResponse.json(reports);
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy danh sách báo cáo' },
      { status: 500 }
    );
  }
}

// POST: Người dùng tạo báo cáo vi phạm mới
export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const { targetId, type, reason } = body;

    if (!targetId || !reason) {
      return NextResponse.json(
        { message: 'Vui lòng cung cấp targetId và lý do báo cáo' },
        { status: 400 }
      );
    }

    await connectDB();
    const report = await Report.create({
      reporterId: user!.id,
      targetId,
      type: type || 'POST',
      reason: reason.trim(),
      status: 'PENDING',
    });

    return NextResponse.json(report, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi gửi báo cáo' },
      { status: 500 }
    );
  }
}
