import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { approveAllPendingRequestsForUser } from '@/services/followService';

function extractSettings(user: { isPrivate?: boolean; settings?: { emailNotifications?: boolean; pushNotifications?: boolean; darkMode?: boolean } }) {
  return {
    isPrivate: Boolean(user.isPrivate),
    emailNotifications: user.settings?.emailNotifications ?? true,
    pushNotifications: user.settings?.pushNotifications ?? true,
    darkMode: user.settings?.darkMode ?? false,
  };
}

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  return NextResponse.json(extractSettings(user!));
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    await connectDB();

    const currentUser = await User.findById(user!._id);
    if (!currentUser) {
      return NextResponse.json({ message: 'Người dùng không tồn tại' }, { status: 404 });
    }

    const wasPrivate = Boolean(currentUser.isPrivate);

    if (typeof body.isPrivate === 'boolean') {
      currentUser.isPrivate = body.isPrivate;
    }

    currentUser.settings = {
      emailNotifications:
        typeof body.emailNotifications === 'boolean'
          ? body.emailNotifications
          : (currentUser.settings?.emailNotifications ?? true),
      pushNotifications:
        typeof body.pushNotifications === 'boolean'
          ? body.pushNotifications
          : (currentUser.settings?.pushNotifications ?? true),
      darkMode:
        typeof body.darkMode === 'boolean'
          ? body.darkMode
          : (currentUser.settings?.darkMode ?? false),
    };

    await currentUser.save();

    // Khi chuyển tài khoản từ riêng tư sang công khai, tự động duyệt các yêu cầu đang chờ
    let approvedRequests = 0;
    if (wasPrivate && !currentUser.isPrivate) {
      approvedRequests = await approveAllPendingRequestsForUser(currentUser._id);
    }

    const refreshed = approvedRequests > 0 ? await User.findById(currentUser._id) : currentUser;

    return NextResponse.json({
      settings: extractSettings(refreshed || currentUser),
      user: (refreshed || currentUser).toJSON(),
      approvedRequests,
    });
  } catch (error: any) {
    console.error('Error updating settings:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi cập nhật cài đặt' },
      { status: 500 }
    );
  }
}
