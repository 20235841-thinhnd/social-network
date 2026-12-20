import mongoose from 'mongoose';
import { connectDB } from '@/config/db';
import { Notification, INotification, NotificationType } from '@/models/Notification';
import { User } from '@/models/User';
import { emitNotification } from '@/realtime/emitter';

export interface CreateNotificationParams {
  recipientId: string | mongoose.Types.ObjectId;
  actorId: string | mongoose.Types.ObjectId;
  type: NotificationType;
  message: string;
  targetUrl?: string;
  title?: string;
}

export async function createNotification(params: CreateNotificationParams): Promise<INotification | null> {
  const { recipientId, actorId, type, message, targetUrl = '/', title = '' } = params;

  // Do not notify if actor is the same as recipient
  if (recipientId.toString() === actorId.toString()) {
    return null;
  }

  try {
    await connectDB();
    const notification = await Notification.create({
      recipientId: new mongoose.Types.ObjectId(recipientId.toString()),
      actorId: new mongoose.Types.ObjectId(actorId.toString()),
      type,
      message,
      targetUrl,
      title,
      read: false,
    });

    // Phát sóng realtime thông báo mới tới room `user_{recipientId}`
    const actor = await User.findById(actorId).select('name username avatar').lean();
    emitNotification(
      recipientId.toString(),
      formatNotification({
        ...notification.toObject(),
        _id: notification._id,
        actorId: actor || actorId,
      })
    );

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    return null;
  }
}

export function formatNotification(doc: any) {
  const actor = doc.actorId;
  const isActorPopulated = actor && typeof actor === 'object' && ('name' in actor || 'username' in actor);

  return {
    id: doc._id ? doc._id.toString() : doc.id,
    actor: {
      id: isActorPopulated ? (actor._id ? actor._id.toString() : actor.id) : (doc.actorId?.toString() || ''),
      name: isActorPopulated ? (actor.name || actor.username || 'Circlo User') : 'Circlo User',
      avatar: isActorPopulated ? (actor.avatar || '') : '',
    },
    type: doc.type,
    message: doc.message || doc.content || '',
    targetUrl: doc.targetUrl || '/',
    read: Boolean(doc.read),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  };
}
