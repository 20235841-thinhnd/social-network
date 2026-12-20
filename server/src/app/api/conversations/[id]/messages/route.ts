import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Conversation } from '@/models/Conversation';
import { Message } from '@/models/Message';
import { emitMessagesRead, emitNewMessage } from '@/realtime/emitter';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: 'Mã cuộc trò chuyện không hợp lệ' }, { status: 400 });
  }

  const { searchParams } = new URL(req.url);
  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '50', 10)));

  try {
    await connectDB();

    const conversation = await Conversation.findById(id);
    if (!conversation) {
      return NextResponse.json({ message: 'Không tìm thấy cuộc trò chuyện' }, { status: 404 });
    }

    const isParticipant = conversation.participants.some(
      p => p.toString() === user!._id.toString()
    );
    if (!isParticipant) {
      return NextResponse.json(
        { message: 'Bạn không có quyền xem cuộc trò chuyện này' },
        { status: 403 }
      );
    }

    // Mark unread messages as read by adding current user to readBy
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
      emitMessagesRead(
        id,
        user!._id.toString(),
        conversation.participants.map(p => p.toString())
      );
    }

    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .limit(limit);

    const formattedMessages = messages.map(m => ({
      id: m._id ? m._id.toString() : m.id,
      senderId: m.senderId.toString(),
      content: m.content,
      image: m.image || '',
      createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
    }));

    return NextResponse.json(formattedMessages);
  } catch (error: any) {
    console.error('Error fetching messages:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi tải tin nhắn' },
      { status: 500 }
    );
  }
}

export async function POST(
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
    const body = await req.json();
    const content = body.content?.trim();
    const image = body.image?.trim() || '';

    if (!content && !image) {
      return NextResponse.json(
        { message: 'Nội dung tin nhắn không được để trống' },
        { status: 400 }
      );
    }

    await connectDB();

    const conversation = await Conversation.findById(id);
    if (!conversation) {
      return NextResponse.json({ message: 'Không tìm thấy cuộc trò chuyện' }, { status: 404 });
    }

    const isParticipant = conversation.participants.some(
      p => p.toString() === user!._id.toString()
    );
    if (!isParticipant) {
      return NextResponse.json(
        { message: 'Bạn không phải là thành viên trong cuộc trò chuyện này' },
        { status: 403 }
      );
    }

    const newMessage = await Message.create({
      conversationId: conversation._id,
      senderId: user!._id,
      content: content || 'Đã gửi một hình ảnh',
      image,
      readBy: [user!._id],
    });

    // Update conversation lastMessage and lastMessageAt
    conversation.lastMessage = content || '[Hình ảnh]';
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const formattedMessage = {
      id: newMessage._id ? newMessage._id.toString() : newMessage.id,
      conversationId: id,
      senderId: user!._id.toString(),
      content: newMessage.content,
      image: newMessage.image || '',
      createdAt: newMessage.createdAt
        ? new Date(newMessage.createdAt).toISOString()
        : new Date().toISOString(),
    };

    // Phát sóng tin nhắn realtime tới room hội thoại và các thành viên
    emitNewMessage(
      id,
      formattedMessage,
      conversation.participants.map(p => p.toString())
    );

    return NextResponse.json(formattedMessage);
  } catch (error: any) {
    console.error('Error sending message:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi gửi tin nhắn' },
      { status: 500 }
    );
  }
}
