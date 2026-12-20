import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { AdminSetting, adminSettingKeys, clearAdminSettingsCache, getAdminSettings } from '@/models/AdminSetting';
import { errorMessage, logAdminAction } from '@/services/adminService';

// GET /api/admin/settings — thiết lập quản trị hiện tại.
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;
  try {
    await connectDB();
    const settings = await getAdminSettings();
    return NextResponse.json(settings.toJSON());
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi lấy thiết lập quản trị') }, { status: 500 });
  }
}

// PUT /api/admin/settings — cập nhật một phần hoặc toàn bộ thiết lập.
export async function PUT(req: NextRequest) {
  const { user: admin, errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;
  try {
    const body = await req.json();
    const update: Record<string, unknown> = {};
    for (const key of adminSettingKeys) {
      if (key in body) {
        if (typeof body[key] !== 'boolean') {
          return NextResponse.json({ message: `Giá trị "${key}" phải là true/false` }, { status: 400 });
        }
        update[key] = body[key];
      }
    }
    if ('autoFlagReportThreshold' in body) {
      const threshold = Number(body.autoFlagReportThreshold);
      if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100) {
        return NextResponse.json({ message: 'Ngưỡng báo cáo phải là số nguyên từ 0 đến 100' }, { status: 400 });
      }
      update.autoFlagReportThreshold = threshold;
    }
    if (!Object.keys(update).length) {
      return NextResponse.json({ message: 'Không có thiết lập nào để cập nhật' }, { status: 400 });
    }

    await connectDB();
    await getAdminSettings();
    const settings = await AdminSetting.findOneAndUpdate(
      { key: 'global' },
      { $set: { ...update, updatedBy: admin!._id } },
      { new: true }
    );
    clearAdminSettingsCache();
    await logAdminAction(admin!, 'Cập nhật thiết lập', 'admin_settings', `Thay đổi: ${Object.keys(update).join(', ')}`);
    return NextResponse.json({ success: true, settings: settings!.toJSON(), message: 'Đã lưu thiết lập quản trị' });
  } catch (error) {
    return NextResponse.json({ message: errorMessage(error, 'Lỗi khi lưu thiết lập quản trị') }, { status: 500 });
  }
}
