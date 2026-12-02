import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';

  try {
    await connectDB();
    const filter: any = { status: { $ne: 'LOCKED' } };

    if (q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ name: regex }, { username: regex }, { email: regex }];
    }

    const users = await User.find(filter).limit(30).sort({ createdAt: -1 });
    return NextResponse.json(users.map(u => u.toJSON()));
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi tìm kiếm người dùng' },
      { status: 500 }
    );
  }
}
