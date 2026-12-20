import {
  AlertTriangle,
  BellRing,
  Heart,
  MessageCircle,
  Reply,
  UserCheck,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import type { Notification } from '../../types';
import { Avatar } from '../ui';

const icons: Record<Notification['type'], LucideIcon> = {
  POST_LIKE: Heart,
  POST_COMMENT: MessageCircle,
  COMMENT_REPLY: Reply,
  NEW_FOLLOWER: UserPlus,
  FRIEND_REQUEST: UserPlus,
  FRIEND_ACCEPTED: UserCheck,
  FRIEND_REMOVED: UserMinus,
  SYSTEM: BellRing,
  WARNING: AlertTriangle,
};

export function relativeNotificationTime(date: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function NotificationItem({
  notification,
  onSelect,
}: {
  notification: Notification;
  onSelect: (notification: Notification) => void;
}) {
  const Icon = icons[notification.type] ?? BellRing;
  const actorName = notification.actor?.name || 'System';
  return (
    <button
      type="button"
      onClick={() => onSelect(notification)}
      className={`group flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 ${
        notification.read ? 'bg-white' : 'bg-violet-50/70'
      }`}
    >
      <div className="relative shrink-0">
        <Avatar src={notification.actor?.avatar} name={actorName} />
        <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-white text-violet-600 shadow ring-1 ring-slate-100">
          <Icon className="size-3" />
        </span>
      </div>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-5 text-slate-600">
          <strong className="font-bold text-slate-900">{actorName}</strong>{' '}
          {notification.message}
        </span>
        <span
          className={`mt-1 block text-xs ${notification.read ? 'text-slate-400' : 'font-semibold text-violet-600'}`}
        >
          {relativeNotificationTime(notification.createdAt)}
        </span>
      </span>
      {!notification.read && (
        <span
          aria-label="Unread"
          className="mt-2 size-2.5 shrink-0 rounded-full bg-violet-600 ring-4 ring-violet-100"
        />
      )}
    </button>
  );
}
