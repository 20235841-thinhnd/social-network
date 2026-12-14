import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';
import { User } from '@/models/User';

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const { name, bio, avatar, cover } = body;

    const updatedUser = await User.findById(user.id);
    if (!updatedUser) {
      return NextResponse.json({ message: 'Người dùng không tồn tại' }, { status: 404 });
    }

    if (name !== undefined) updatedUser.name = name.trim();
    if (bio !== undefined) updatedUser.bio = bio.trim();
    if (avatar !== undefined) updatedUser.avatar = avatar.trim();
    if (cover !== undefined) updatedUser.cover = cover.trim();

    await updatedUser.save();

    return NextResponse.json(updatedUser.toJSON());
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi cập nhật hồ sơ cá nhân' },
      { status: 500 }
    );
  }
}
