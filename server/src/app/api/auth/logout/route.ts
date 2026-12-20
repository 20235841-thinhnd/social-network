import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { blacklistToken } from '@/config/redis';

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const decoded = jwt.decode(token) as { exp?: number } | null;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const ttlSeconds = decoded?.exp ? Math.max(1, decoded.exp - nowSeconds) : 7 * 24 * 60 * 60;
    await blacklistToken(token, ttlSeconds);
  }

  return NextResponse.json({
    success: true,
    message: 'Đăng xuất thành công',
  });
}
