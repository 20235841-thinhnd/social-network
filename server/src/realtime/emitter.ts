import type { Server as SocketIOServer } from 'socket.io';

declare global {
  // eslint-disable-next-line no-var
  var circloIO: SocketIOServer | undefined;
}

export const userRoom = (userId: string) => `user_${userId}`;
export const conversationRoom = (conversationId: string) => `conversation_${conversationId}`;

export function setSocketIO(io: SocketIOServer): void {
  global.circloIO = io;
}

export function getSocketIO(): SocketIOServer | null {
  return global.circloIO ?? null;
}

export interface RealtimeMessagePayload {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  image?: string;
  createdAt: string;
}

export interface RealtimeNotificationPayload {
  id: string;
  actor: {
    id: string;
    name: string;
    avatar?: string;
  };
  type: string;
  message: string;
  targetUrl: string;
  read: boolean;
  createdAt: string;
}

/**
 * Phát sóng thông báo mới tới room cá nhân `user_{recipientId}`.
 */
export function emitNotification(
  recipientId: string,
  payload: RealtimeNotificationPayload
): void {
  const io = getSocketIO();
  if (!io || !recipientId) return;
  io.to(userRoom(recipientId)).emit('notification:new', payload);
}

/**
 * Phát sóng tin nhắn mới tới `conversation_{id}` và các room `user_{participantId}`.
 * Socket.io tự động khử trùng lặp nếu một socket nằm trong cả hai room.
 */
export function emitNewMessage(
  conversationId: string,
  payload: RealtimeMessagePayload,
  participantIds: string[] = []
): void {
  const io = getSocketIO();
  if (!io || !conversationId) return;

  const rooms = [
    conversationRoom(conversationId),
    ...participantIds.filter(Boolean).map(id => userRoom(id)),
  ];

  io.to(rooms).emit('message:new', payload);
  io.to(rooms).emit('message:received', payload);
}

/**
 * Phát sóng sự kiện đã đọc tin nhắn trong cuộc trò chuyện.
 */
export function emitMessagesRead(
  conversationId: string,
  readerId: string,
  participantIds: string[] = []
): void {
  const io = getSocketIO();
  if (!io || !conversationId) return;

  const rooms = [
    conversationRoom(conversationId),
    ...participantIds.filter(Boolean).map(id => userRoom(id)),
  ];

  io.to(rooms).emit('message:read', {
    conversationId,
    readerId,
    readAt: new Date().toISOString(),
  });
}

/**
 * Phát sóng trạng thái online/offline của người dùng.
 */
export function emitUserStatus(
  userId: string,
  online: boolean,
  lastSeen: string
): void {
  const io = getSocketIO();
  if (!io || !userId) return;

  const statusPayload = { userId, online, lastSeen };
  io.emit('user:status', statusPayload);
  if (online) {
    io.emit('user:online', statusPayload);
  } else {
    io.emit('user:offline', statusPayload);
  }
}
