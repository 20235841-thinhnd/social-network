import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { connectDB } from '../config/db';
import { isTokenBlacklisted } from '../config/redis';
import { User, IUser } from '../models/User';
import { isMaintenanceMode, MAINTENANCE_MESSAGE } from '../models/AdminSetting';

const JWT_SECRET = process.env.JWT_SECRET;

export interface TokenPayload {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN';
  username: string;
}

export function generateToken(user: IUser): string {
  if (!JWT_SECRET) throw new Error('JWT_SECRET chưa được cấu hình');
  const payload: TokenPayload = {
    id: user.id || (user._id ? user._id.toString() : ''),
    email: user.email,
    role: user.role,
    username: user.username,
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export async function getAuthUser(req: NextRequest): Promise<IUser | null> {
  if (!JWT_SECRET) return null;
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.split(' ')[1];
  try {
    if (await isTokenBlacklisted(token)) return null;
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    if (!decoded || !decoded.id) return null;

    await connectDB();
    const user = await User.findById(decoded.id);
    if (!user || user.status === 'LOCKED') return null;

    return user;
  } catch (error) {
    return null;
  }
}

export async function requireAuth(req: NextRequest): Promise<{ user?: IUser; errorResponse?: NextResponse }> {
  const user = await getAuthUser(req);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { message: 'Bạn chưa đăng nhập hoặc phiên làm việc đã hết hạn' },
        { status: 401 }
      ),
    };
  }
  // Chế độ bảo trì: chỉ Admin được dùng hệ thống.
  if (user.role !== 'ADMIN' && (await isMaintenanceMode())) {
    return { errorResponse: NextResponse.json({ message: MAINTENANCE_MESSAGE, maintenance: true }, { status: 503 }) };
  }
  return { user };
}

export async function requireAdmin(req: NextRequest): Promise<{ user?: IUser; errorResponse?: NextResponse }> {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return { errorResponse };

  if (user?.role !== 'ADMIN') {
    return {
      errorResponse: NextResponse.json(
        { message: 'Bạn không có quyền quản trị viên (Admin) để thực hiện thao tác này' },
        { status: 403 }
      ),
    };
  }
  return { user };
}
