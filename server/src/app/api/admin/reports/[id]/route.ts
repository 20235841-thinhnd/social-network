import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Report } from '@/models/Report';
import { ActivityLog } from '@/models/ActivityLog';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user: adminUser, errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;

  try {
    const body = await req.json();
    const { status } = body;

    if (!['PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED'].includes(status)) {
      return NextResponse.json(
        { message: 'Trạng thái không hợp lệ. Chỉ chấp nhận PENDING, IN_REVIEW, RESOLVED, REJECTED' },
        { status: 400 }
      );
    }

    await connectDB();
    const report = await Report.findById(id);
    if (!report) {
      return NextResponse.json({ message: 'Không tìm thấy báo cáo' }, { status: 404 });
    }

    report.status = status;
    report.resolvedBy = adminUser!.id as any;
    await report.save();

    await ActivityLog.create({
      adminId: adminUser!.id,
      adminName: adminUser!.name,
      action: 'Xử lý báo cáo',
      target: report.targetId,
      detail: `Cập nhật trạng thái báo cáo ${id} thành ${status}`,
    });

    return NextResponse.json({
      success: true,
      report,
      message: 'Cập nhật trạng thái báo cáo thành công',
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi cập nhật báo cáo' },
      { status: 500 }
    );
  }
}
