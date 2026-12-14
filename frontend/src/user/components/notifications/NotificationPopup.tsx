import { Bell, CheckCheck, LoaderCircle, RefreshCw } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import {
  useNotificationActions,
  useNotifications,
  useUnreadNotificationCount,
} from '../../hooks/useSocialQueries';
import type { Notification } from '../../types';
import { Button } from '../ui';
import { NotificationItem } from './NotificationItem';

export function NotificationPopup({ onClose }: { onClose: () => void }) {
  const query = useNotifications(7, 1);
  const unreadQuery = useUnreadNotificationCount();
  const actions = useNotificationActions();
  const navigate = useNavigate();
  const notifications = query.data?.data ?? [];
  const unread = unreadQuery.data?.count ?? 0;

  const selectNotification = async (notification: Notification) => {
    if (!notification.read) await actions.read.mutateAsync(notification.id);
    onClose();
    navigate(notification.targetUrl);
  };

  return (
    <section
      aria-label="Recent notifications"
      className="fixed inset-x-3 top-[4.5rem] z-50 max-h-[calc(100dvh-5.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[390px] sm:max-w-[calc(100vw-2rem)]"
    >
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
        <div>
          <h2 className="font-bold text-slate-950">Notifications</h2>
          <p className="text-xs text-slate-500">
            {unread ? `${unread} unread` : 'You’re all caught up'}
          </p>
        </div>
        {unread > 0 && (
          <Button
            variant="ghost"
            className="min-h-8 px-2.5 text-xs"
            loading={actions.readAll.isPending}
            onClick={() => actions.readAll.mutate()}
          >
            <CheckCheck className="size-4" />
            Mark all read
          </Button>
        )}
      </header>
      <div className="max-h-[min(430px,calc(100dvh-12rem))] divide-y divide-slate-100 overflow-y-auto overscroll-contain">
        {query.isLoading && (
          <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <LoaderCircle className="size-5 animate-spin text-violet-600" />
            Loading updates…
          </div>
        )}
        {query.isError && (
          <div className="flex min-h-48 flex-col items-center justify-center px-6 text-center">
            <RefreshCw className="size-7 text-slate-400" />
            <p className="mt-3 text-sm font-bold text-slate-800">Couldn’t load notifications</p>
            <button
              onClick={() => query.refetch()}
              className="mt-2 text-xs font-bold text-violet-600"
            >
              Try again
            </button>
          </div>
        )}
        {!query.isLoading && !query.isError && notifications.length === 0 && (
          <div className="flex min-h-48 flex-col items-center justify-center px-6 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
              <Bell className="size-5" />
            </span>
            <p className="mt-3 text-sm font-bold text-slate-800">No notifications yet</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              New activity from your circle will appear here.
            </p>
          </div>
        )}
        {notifications.map(notification => (
          <NotificationItem
            key={notification.id}
            notification={notification}
            onSelect={selectNotification}
          />
        ))}
      </div>
      <Link
        to="/notifications"
        onClick={onClose}
        className="block border-t border-slate-100 px-4 py-3 text-center text-sm font-bold text-violet-600 hover:bg-violet-50"
      >
        See all notifications
      </Link>
    </section>
  );
}
