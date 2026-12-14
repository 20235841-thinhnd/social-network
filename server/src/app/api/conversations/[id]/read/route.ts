import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Conversation } from '@/models/Conversation';
import { Message } from '@/models/Message';
import { emitMessagesRead } from '@/realtime/emitter';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: 'Mã cuộc trò chuyện không hợp lệ' }, { status: 400 });
  }

  try {
    await connectDB();

    const conversation = await Conversation.findById(id).select('participants');
    if (!conversation) {
      return NextResponse.json({ message: 'Không tìm thấy cuộc trò chuyện' }, { status: 404 });
    }

    const participantIds = conversation.participants.map(p => p.toString());
    if (!participantIds.includes(user!._id.toString())) {
      return NextResponse.json(
        { message: 'Bạn không phải thành viên cuộc trò chuyện này' },
        { status: 403 }
      );
    }

    const updateRes = await Message.updateMany(
      {
        conversationId: conversation._id,
        senderId: { $ne: user!._id },
        readBy: { $ne: user!._id },
      },
      {
        $addToSet: { readBy: user!._id },
      }
    );

    if (updateRes.modifiedCount > 0) {
      emitMessagesRead(id, user!._id.toString(), participantIds);
    }

    return NextResponse.json({ ok: true, modifiedCount: updateRes.modifiedCount });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || 'Lỗi khi đánh dấu đã đọc tin nhắn' },
      { status: 500 }
    );
  }
}
