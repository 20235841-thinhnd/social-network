import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Report } from '@/models/Report';
import { Post } from '@/models/Post';
import { enumFilter, errorMessage, httpStatusOf } from '@/services/adminService';
import { resolveReportTargets, syncReportedFlag, validateReportTarget } from '@/services/adminReports';

const REPORT_TYPES = ['POST', 'COMMENT', 'USER', 'MESSAGE'] as const;
const REPORT_STATUSES = ['PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED'] as const;

// GET: Admin lấy danh sách báo cáo ?status&type&limit (mặc định 200) — kèm xem trước đối tượng bị báo cáo.
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const status = enumFilter(searchParams.get('status'), REPORT_STATUSES);
  const type = enumFilter(searchParams.get('type'), REPORT_TYPES);
  const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') || '200') || 200));
  if (status === null || type === null) {
    return NextResponse.json({ message: 'Bộ lọc trạng thái hoặc loại báo cáo không hợp lệ' }, { status: 400 });
  }

  try {
    await connectDB();
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (type) filter.type = type;

    const reports = await Report.find(filter)
      .populate('reporterId', 'name username avatar')
      .populate('resolvedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(limit);
    const targetOf = await resolveReportTargets(reports);

    return NextResponse.json(reports.map(report => ({ ...report.toJSON(), target: targetOf(report) })));
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi lấy danh sách báo cáo') }, { status: 500 });
  }
}

// POST: Người dùng tạo báo cáo vi phạm mới
export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const { targetId, reason } = body;
    const type = body.type || 'POST';

    if (!targetId || !reason?.trim()) {
      return NextResponse.json(
        { message: 'Vui lòng cung cấp targetId và lý do báo cáo' },
        { status: 400 }
      );
    }
    if (!REPORT_TYPES.includes(type)) {
      return NextResponse.json({ message: 'Loại báo cáo không hợp lệ (POST, COMMENT, USER, MESSAGE)' }, { status: 400 });
    }

    await connectDB();
    // Đối tượng phải tồn tại, người báo cáo nhìn thấy được và không phải của chính họ.
    const target = await validateReportTarget(user!, type, String(targetId));
    const duplicate = await Report.exists({
      reporterId: user!.id,
      type,
      targetId: { $in: target.duplicateKeys },
      status: { $in: ['PENDING', 'IN_REVIEW'] },
    });
    if (duplicate) {
      return NextResponse.json({ message: 'Bạn đã báo cáo nội dung này và đang chờ xử lý' }, { status: 409 });
    }

    const report = await Report.create({
      reporterId: user!.id,
      targetId: target.targetId,
      type,
      reason: String(reason).trim().slice(0, 1000),
      status: 'PENDING',
    });

    // Cập nhật bộ đếm báo cáo của bài viết và tự gắn cờ REPORTED khi đạt ngưỡng trong thiết lập.
    if (type === 'POST') {
      await Post.updateOne({ _id: target.targetId }, { $inc: { reportsCount: 1 } }, { timestamps: false });
    }
    await syncReportedFlag(type, target.targetId);

    return NextResponse.json(report, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi gửi báo cáo') }, { status: httpStatusOf(error) });
  }
}
