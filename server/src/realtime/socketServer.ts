import type { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { connectDB } from '@/config/db';
import { createRedisPubSubClients, initRedis, isTokenBlacklisted } from '@/config/redis';
import type { TokenPayload } from '@/middlewares/auth';
import { Conversation } from '@/models/Conversation';
import { Message } from '@/models/Message';
import { User } from '@/models/User';
import {
  conversationRoom,
  emitMessagesRead,
  emitNewMessage,
  emitUserStatus,
  setSocketIO,
  userRoom,
} from './emitter';
import {
  getAllOnlineUserIds,
  getPresenceForUsers,
  markUserSocketConnected,
  markUserSocketDisconnected,
} from './presence';

export interface SocketUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'USER' | 'ADMIN';
  avatar: string;
}

type AckCallback<T = unknown> = (response: { ok: boolean; data?: T; message?: string }) => void;

function extractSocketToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }

  const headerAuth = socket.handshake.headers?.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }

  const queryToken = socket.handshake.query?.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.replace(/^Bearer\s+/i, '').trim();
  }

  return null;
}

function getCorsOrigins(): string | string[] | boolean {
  const raw = process.env.FRONTEND_URL?.trim();
  if (!raw || raw === '*') return true;
  const list = raw
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
  return list.length === 1 ? list[0] : list;
}

function parseConversationId(input: unknown): string {
  if (typeof input === 'string') return input.trim();
  if (input && typeof input === 'object' && 'conversationId' in input) {
    const val = (input as { conversationId?: unknown }).conversationId;
    return typeof val === 'string' ? val.trim() : '';
  }
  return '';
}

export async function initSocketServer(httpServer: HttpServer): Promise<SocketIOServer> {
  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: getCorsOrigins(),
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  // Khởi tạo Redis + Redis Pub/Sub Adapter (graceful fallback nếu không có Redis)
  await initRedis();
  const pubSub = await createRedisPubSubClients();
  if (pubSub) {
    io.adapter(createAdapter(pubSub.pubClient, pubSub.subClient));
    console.log('✅ Socket.io Redis Adapter enabled');
  }

  // Middleware xác thực JWT cho kết nối Socket.io
  io.use(async (socket, next) => {
    try {
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        return next(new Error('SERVER_CONFIG_ERROR: JWT_SECRET chưa được cấu hình'));
      }

      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error('UNAUTHORIZED: Thiếu JWT token xác thực'));
      }

      if (await isTokenBlacklisted(token)) {
        return next(new Error('UNAUTHORIZED: Phiên đăng nhập đã đăng xuất'));
      }

      const decoded = jwt.verify(token, secret) as TokenPayload;
      if (!decoded?.id) {
        return next(new Error('UNAUTHORIZED: Token không hợp lệ'));
      }

      await connectDB();
      const user = await User.findById(decoded.id).select('name username email role status avatar');
      if (!user || user.status === 'LOCKED') {
        return next(new Error('UNAUTHORIZED: Tài khoản không tồn tại hoặc đã bị khóa'));
      }

      socket.data.user = {
        id: user._id.toString(),
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar || '',
      } satisfies SocketUser;

      return next();
    } catch {
      return next(new Error('UNAUTHORIZED: JWT token hết hạn hoặc không hợp lệ'));
    }
  });

  io.on('connection', async socket => {
    const user = socket.data.user as SocketUser;
    if (!user) {
      socket.disconnect(true);
      return;
    }

    // 1. Tham gia room cá nhân: user_{userId}
    await socket.join(userRoom(user.id));

    // 2. Tự động tham gia các room hội thoại hiện có: conversation_{id}
    try {
      await connectDB();
      const conversations = await Conversation.find({ participants: user.id }).select('_id').lean();
      for (const conv of conversations) {
        await socket.join(conversationRoom(conv._id.toString()));
      }
    } catch (err) {
      console.error('⚠️  Socket auto-join conversations error:', err);
    }

    // 3. Cập nhật trạng thái online qua Redis / Presence Store
    const { becameOnline, lastSeen } = await markUserSocketConnected(user.id, socket.id);
    if (becameOnline) {
      emitUserStatus(user.id, true, lastSeen);
    }

    // Gửi danh sách user đang online cho client vừa kết nối
    const onlineUsers = await getAllOnlineUserIds();
    socket.emit('presence:online_users', { userIds: onlineUsers });

    // --- Event: Tham gia room cuộc trò chuyện (khi tạo hội thoại mới hoặc mở chat) ---
    socket.on('conversation:join', async (payload: unknown, ack?: AckCallback) => {
      const conversationId = parseConversationId(payload);
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return ack?.({ ok: false, message: 'Mã cuộc trò chuyện không hợp lệ' });
      }
      try {
        await connectDB();
        const conv = await Conversation.findOne({
          _id: conversationId,
          participants: user.id,
        }).select('_id');
        if (!conv) {
          return ack?.({ ok: false, message: 'Bạn không thuộc cuộc trò chuyện này' });
        }
        await socket.join(conversationRoom(conversationId));
        return ack?.({ ok: true, data: { room: conversationRoom(conversationId) } });
      } catch (err) {
        return ack?.({
          ok: false,
          message: err instanceof Error ? err.message : 'Lỗi khi tham gia phòng chat',
        });
      }
    });

    // --- Event: Rời room cuộc trò chuyện ---
    socket.on('conversation:leave', async (payload: unknown, ack?: AckCallback) => {
      const conversationId = parseConversationId(payload);
      if (!conversationId) {
        return ack?.({ ok: false, message: 'Mã cuộc trò chuyện không hợp lệ' });
      }
      await socket.leave(conversationRoom(conversationId));
      return ack?.({ ok: true });
    });

    // --- Event: Gửi tin nhắn trực tiếp qua Socket (`message:send`) ---
    socket.on(
      'message:send',
      async (
        payload: { conversationId?: string; content?: string; image?: string },
        ack?: AckCallback
      ) => {
        const conversationId = typeof payload?.conversationId === 'string' ? payload.conversationId.trim() : '';
        const content = typeof payload?.content === 'string' ? payload.content.trim() : '';
        const image = typeof payload?.image === 'string' ? payload.image.trim() : '';

        if (!mongoose.Types.ObjectId.isValid(conversationId)) {
          return ack?.({ ok: false, message: 'Mã cuộc trò chuyện không hợp lệ' });
        }
        if (!content && !image) {
          return ack?.({ ok: false, message: 'Nội dung tin nhắn không được để trống' });
        }

        try {
          await connectDB();
          const conversation = await Conversation.findById(conversationId);
          if (!conversation) {
            return ack?.({ ok: false, message: 'Không tìm thấy cuộc trò chuyện' });
          }

          const participantIds = conversation.participants.map(p => p.toString());
          if (!participantIds.includes(user.id)) {
            return ack?.({ ok: false, message: 'Bạn không phải thành viên cuộc trò chuyện này' });
          }

          // Đảm bảo socket người gửi đã ở trong room hội thoại
          await socket.join(conversationRoom(conversationId));

          const newMessage = await Message.create({
            conversationId: conversation._id,
            senderId: new mongoose.Types.ObjectId(user.id),
            content: content || 'Đã gửi một hình ảnh',
            image,
            readBy: [new mongoose.Types.ObjectId(user.id)],
          });

          conversation.lastMessage = content || '[Hình ảnh]';
          conversation.lastMessageAt = new Date();
          await conversation.save();

          const formattedMessage = {
            id: newMessage._id.toString(),
            conversationId,
            senderId: user.id,
            content: newMessage.content,
            image: newMessage.image || '',
            createdAt: newMessage.createdAt
              ? new Date(newMessage.createdAt).toISOString()
              : new Date().toISOString(),
          };

          emitNewMessage(conversationId, formattedMessage, participantIds);

          return ack?.({ ok: true, data: formattedMessage });
        } catch (err) {
          return ack?.({
            ok: false,
            message: err instanceof Error ? err.message : 'Lỗi khi gửi tin nhắn',
          });
        }
      }
    );

    // --- Event: Đánh dấu đã đọc tin nhắn (`message:read`) ---
    socket.on('message:read', async (payload: unknown, ack?: AckCallback) => {
      const conversationId = parseConversationId(payload);
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return ack?.({ ok: false, message: 'Mã cuộc trò chuyện không hợp lệ' });
      }

      try {
        await connectDB();
        const conversation = await Conversation.findById(conversationId).select('participants');
        if (!conversation) {
          return ack?.({ ok: false, message: 'Không tìm thấy cuộc trò chuyện' });
        }

        const participantIds = conversation.participants.map(p => p.toString());
        if (!participantIds.includes(user.id)) {
          return ack?.({ ok: false, message: 'Bạn không phải thành viên cuộc trò chuyện này' });
        }

        const userObjectId = new mongoose.Types.ObjectId(user.id);
        await Message.updateMany(
          {
            conversationId: conversation._id,
            senderId: { $ne: userObjectId },
            readBy: { $ne: userObjectId },
          },
          { $addToSet: { readBy: userObjectId } }
        );

        emitMessagesRead(conversationId, user.id, participantIds);
        return ack?.({ ok: true });
      } catch (err) {
        return ack?.({
          ok: false,
          message: err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái đã đọc',
        });
      }
    });

    // --- Event: Trạng thái đang nhập tin nhắn (`user:typing`, `typing:start`, `typing:stop`) ---
    const handleTyping = (conversationId: string, isTyping: boolean) => {
      if (!conversationId) return;
      const room = conversationRoom(conversationId);
      if (!socket.rooms.has(room)) return;
      socket.to(room).emit('user:typing', {
        conversationId,
        userId: user.id,
        name: user.name,
        isTyping,
      });
    };

    socket.on('user:typing', (payload: { conversationId?: string; isTyping?: boolean }) => {
      const conversationId = parseConversationId(payload);
      handleTyping(conversationId, Boolean(payload?.isTyping ?? true));
    });

    socket.on('typing:start', (payload: unknown) => {
      handleTyping(parseConversationId(payload), true);
    });

    socket.on('typing:stop', (payload: unknown) => {
      handleTyping(parseConversationId(payload), false);
    });

    // --- Event: Kiểm tra trạng thái online/offline của một danh sách user (`presence:check`) ---
    socket.on(
      'presence:check',
      async (payload: { userIds?: string[] } | string[], ack?: AckCallback) => {
        const userIds = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.userIds)
            ? payload.userIds
            : [];
        const statuses = await getPresenceForUsers(userIds.slice(0, 100));
        ack?.({ ok: true, data: statuses });
      }
    );

    // --- Disconnect ---
    socket.on('disconnect', async () => {
      const { becameOffline, lastSeen: disconnectTime } = await markUserSocketDisconnected(
        user.id,
        socket.id
      );
      if (becameOffline) {
        emitUserStatus(user.id, false, disconnectTime);
      }
    });
  });

  setSocketIO(io);
  return io;
}
