import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { getAllOnlineUserIds, getPresenceForUsers } from '@/realtime/presence';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const rawIds = searchParams.get('userIds') || searchParams.get('ids') || '';
  const userIds = rawIds
    .split(',')
    .map(id => id.trim())
    .filter(Boolean)
    .slice(0, 100);

  try {
    if (userIds.length > 0) {
      const statuses = await getPresenceForUsers(userIds);
      return NextResponse.json({ statuses });
    }

    const onlineUserIds = await getAllOnlineUserIds();
    return NextResponse.json({ onlineUserIds });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Lỗi khi lấy trạng thái trực tuyến' },
      { status: 500 }
    );
  }
}
