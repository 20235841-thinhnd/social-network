import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { ActivityLog } from '@/models/ActivityLog';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const limit = Math.max(1, parseInt(searchParams.get('limit') || '50'));

  try {
    await connectDB();
    const logs = await ActivityLog.find()
      .sort({ createdAt: -1 })
      .limit(limit);

    return NextResponse.json(logs);
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy nhật ký kiểm duyệt' },
      { status: 500 }
    );
  }
}
