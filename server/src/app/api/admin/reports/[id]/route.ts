import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Report, reportActions, type ReportAction } from '@/models/Report';
import { User } from '@/models/User';
import { applyUserStatus, errorMessage, httpStatusOf, isObjectId, logAdminAction } from '@/services/adminService';
import { moderateContent } from '@/services/adminModeration';
import { resolveReportTargets, syncReportedFlag } from '@/services/adminReports';

const REPORT_STATUSES = ['PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED'];
const ACTION_LABEL: Record<ReportAction, string> = {
  NONE: 'không áp dụng biện pháp',
  HIDE_CONTENT: 'ẩn nội dung',
  WARN_USER: 'cảnh báo người vi phạm',
  LOCK_USER: 'khóa tài khoản người vi phạm',
};

/**
 * PATCH /api/admin/reports/:id
 * { status: PENDING | IN_REVIEW | RESOLVED | REJECTED, note?, action?: NONE | HIDE_CONTENT | WARN_USER | LOCK_USER }
 * `action` chỉ áp dụng khi status = RESOLVED.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user: adminUser, errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ message: 'ID báo cáo không hợp lệ' }, { status: 400 });

  try {
    const body = await req.json();
    const { status } = body;
    const note = String(body.note || '').trim().slice(0, 1000);
    const action: ReportAction = body.action || 'NONE';

    if (!REPORT_STATUSES.includes(status)) {
      return NextResponse.json(
        { message: 'Trạng thái không hợp lệ. Chỉ chấp nhận PENDING, IN_REVIEW, RESOLVED, REJECTED' },
        { status: 400 }
      );
    }
    if (!reportActions.includes(action) || (action !== 'NONE' && status !== 'RESOLVED')) {
      return NextResponse.json({ message: 'Biện pháp xử lý không hợp lệ (chỉ áp dụng khi RESOLVED)' }, { status: 400 });
    }

    await connectDB();
    const report = await Report.findById(id);
    if (!report) {
      return NextResponse.json({ message: 'Không tìm thấy báo cáo' }, { status: 404 });
    }
    const previousStatus = report.status;
    const previousAction = report.actionTaken;

    // Báo cáo đã đóng không được xử lý lại trực tiếp (tránh áp dụng biện pháp hai lần);
    // muốn xử lý lại thì mở lại về PENDING / IN_REVIEW trước.
    const CLOSED = ['RESOLVED', 'REJECTED'];
    if (CLOSED.includes(previousStatus) && CLOSED.includes(status)) {
      return NextResponse.json(
        { message: 'Báo cáo này đã được đóng. Hãy mở lại báo cáo trước khi xử lý lại.' },
        { status: 409 }
      );
    }

    // Áp dụng biện pháp lên đối tượng bị báo cáo.
    if (action === 'HIDE_CONTENT') {
      if (report.type !== 'POST' && report.type !== 'COMMENT') {
        return NextResponse.json({ message: 'Chỉ có thể ẩn bài viết hoặc bình luận' }, { status: 400 });
      }
      const hidden = await moderateContent(adminUser!, report.type, report.targetId, 'HIDDEN', note || report.reason);
      if (!hidden) return NextResponse.json({ message: 'Nội dung bị báo cáo không còn tồn tại' }, { status: 404 });
    }
    if (action === 'WARN_USER' || action === 'LOCK_USER') {
      const target = (await resolveReportTargets([report]))(report);
      const offender = target.ownerId ? await User.findById(target.ownerId) : null;
      if (!offender) return NextResponse.json({ message: 'Không tìm thấy người vi phạm' }, { status: 404 });
      await applyUserStatus(adminUser!, offender, action === 'LOCK_USER' ? 'LOCKED' : 'WARNING', note || report.reason);
    }

    report.status = status;
    report.actionTaken = action;
    if (status === 'RESOLVED' || status === 'REJECTED') {
      report.resolutionNote = note;
      report.resolvedBy = adminUser!._id as any;
      report.resolvedAt = new Date();
    } else {
      // Bản ghi đang hoạt động không giữ kết quả đóng cũ; ActivityLog vẫn lưu toàn bộ lịch sử.
      report.resolutionNote = '';
      report.resolvedBy = undefined;
      report.resolvedAt = undefined;
    }
    await report.save();
    // Hết báo cáo đang mở → bài/bình luận "Bị báo cáo" trở về "Hiển thị"; mở lại đủ ngưỡng → gắn cờ lại.
    await syncReportedFlag(report.type, report.targetId);

    await logAdminAction(
      adminUser!,
      'Xử lý báo cáo',
      report.targetId,
      `Báo cáo ${id}: ${previousStatus}${previousAction !== 'NONE' ? ` (${ACTION_LABEL[previousAction]})` : ''} → ${status}${action !== 'NONE' ? `, ${ACTION_LABEL[action]}` : ''}${note ? ` — ${note}` : ''}`,
      'REPORT'
    );

    return NextResponse.json({
      success: true,
      report,
      message: 'Cập nhật trạng thái báo cáo thành công',
    });
  } catch (error) {
    return NextResponse.json(
      { message: errorMessage(error, 'Lỗi khi cập nhật báo cáo') },
      { status: httpStatusOf(error) }
    );
  }
}
