import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/middlewares/auth';
import { connectDB } from '@/config/db';
import { Conversation } from '@/models/Conversation';
import { Message } from '@/models/Message';
import { User, IUser } from '@/models/User';
import { Follow } from '@/models/Follow';
import { getPresenceForUsers } from '@/realtime/presence';

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();

    const conversations = await Conversation.find({
      participants: user!._id,
    })
      .sort({ lastMessageAt: -1 })
      .populate<{ participants: IUser[] }>('participants');

    const conversationIds = conversations.map(c => c._id);

    // Get all messages for these conversations
    const messages = await Message.find({
      conversationId: { $in: conversationIds },
    }).sort({ createdAt: 1 });

    // Group messages by conversationId
    const messagesByConversation = new Map<string, typeof messages>();
    for (const msg of messages) {
      const cId = msg.conversationId.toString();
      if (!messagesByConversation.has(cId)) {
        messagesByConversation.set(cId, []);
      }
      messagesByConversation.get(cId)!.push(msg);
    }

    // Get follow status of other participants
    const otherParticipantIds = conversations
      .map(c => c.participants.find(p => p && p._id.toString() !== user!._id.toString()))
      .filter(Boolean)
      .map(p => p!._id);

    const follows = await Follow.find({
      followerId: user!._id,
      followingId: { $in: otherParticipantIds },
    });
    const followingSet = new Set(follows.map(f => f.followingId.toString()));
    const presenceMap = await getPresenceForUsers(otherParticipantIds.map(id => id.toString()));

    const data = conversations
      .map(c => {
        const other = c.participants.find(p => p && p._id.toString() !== user!._id.toString());
        if (!other) return null;

        const cId = c._id.toString();
        const convMessages = messagesByConversation.get(cId) || [];

        const unreadCount = convMessages.filter(
          m => m.senderId.toString() !== user!._id.toString() && !m.readBy?.some(r => r.toString() === user!._id.toString())
        ).length;

        const otherId = other._id ? other._id.toString() : other.id;

        return {
          id: cId,
          participant: {
            id: otherId,
            name: other.name,
            username: other.username,
            email: other.email,
            avatar: other.avatar || '',
            cover: other.cover || '',
            bio: other.bio || '',
            location: '',
            role: other.role || 'USER',
            followersCount: other.followersCount || 0,
            followingCount: other.followingCount || 0,
            isFollowing: followingSet.has(otherId),
            isOnline: presenceMap[otherId]?.online ?? false,
            lastSeen: presenceMap[otherId]?.lastSeen ?? null,
          },
          messages: convMessages.map(m => ({
            id: m._id ? m._id.toString() : m.id,
            senderId: m.senderId.toString(),
            content: m.content,
            createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
          })),
          unreadCount,
        };
      })
      .filter(Boolean);

    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Error fetching conversations:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi lấy danh sách cuộc trò chuyện' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const recipientId = body.recipientId || body.participantId || body.userId;

    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return NextResponse.json(
        { message: 'Mã người nhận không hợp lệ' },
        { status: 400 }
      );
    }

    if (recipientId.toString() === user!._id.toString()) {
      return NextResponse.json(
        { message: 'Bạn không thể tạo cuộc trò chuyện với chính mình' },
        { status: 400 }
      );
    }

    await connectDB();

    const recipient = await User.findById(recipientId);
    if (!recipient || recipient.status === 'LOCKED') {
      return NextResponse.json(
        { message: 'Không tìm thấy người dùng hoặc tài khoản đã bị khóa' },
        { status: 404 }
      );
    }

    // Find if 1-1 conversation already exists
    let conversation = await Conversation.findOne({
      participants: { $all: [user!._id, recipient._id], $size: 2 },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [user!._id, recipient._id],
        lastMessage: '',
        lastMessageAt: new Date(),
      });
    }

    // Check if user is following recipient
    const isFollowing = Boolean(
      await Follow.findOne({
        followerId: user!._id,
        followingId: recipient._id,
      })
    );

    const recipientIdStr = recipient._id ? recipient._id.toString() : recipient.id;

    return NextResponse.json({
      id: conversation._id.toString(),
      participant: {
        id: recipientIdStr,
        name: recipient.name,
        username: recipient.username,
        email: recipient.email,
        avatar: recipient.avatar || '',
        cover: recipient.cover || '',
        bio: recipient.bio || '',
        location: '',
        role: recipient.role || 'USER',
        followersCount: recipient.followersCount || 0,
        followingCount: recipient.followingCount || 0,
        isFollowing,
      },
      messages: [],
      unreadCount: 0,
    });
  } catch (error: any) {
    console.error('Error creating conversation:', error);
    return NextResponse.json(
      { message: error.message || 'Lỗi khi tạo cuộc trò chuyện' },
      { status: 500 }
    );
  }
}
