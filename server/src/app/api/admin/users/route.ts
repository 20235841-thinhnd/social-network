import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { User } from '@/models/User';
import { searchRegex } from '@/services/adminService';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin(req);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
  const limit = Math.max(1, parseInt(searchParams.get('limit') || '20'));
  const q = searchParams.get('q') || '';
  const status = searchParams.get('status') || '';
  const role = searchParams.get('role') || '';

  try {
    await connectDB();
    const filter: any = {};

    const regex = searchRegex(q);
    if (regex) {
      filter.$or = [{ name: regex }, { username: regex }, { email: regex }];
    }

    if (status && status !== 'ALL' && status !== 'Tất cả') {
      filter.status = status;
    }

    if (role && role !== 'ALL' && role !== 'Tất cả') {
      filter.role = role.toUpperCase();
    }

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    return NextResponse.json({
      users: users.map(u => u.toJSON()),
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy danh sách người dùng' },
      { status: 500 }
    );
  }
}
