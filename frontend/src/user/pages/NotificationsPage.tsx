import { Bell, Check } from 'lucide-react';
import { useNavigate } from 'react-router';
import { NotificationItem } from '../components/notifications/NotificationItem';
import { Button, Card, EmptyState, LoadingState, PageHeader } from '../components/ui';
import {
  useNotificationActions,
  useNotifications,
  useUnreadNotificationCount,
} from '../hooks/useSocialQueries';
import type { Notification } from '../types';

export function NotificationsPage() {
  const { data, isLoading, isError } = useNotifications();
  const actions = useNotificationActions();
  const unreadQuery = useUnreadNotificationCount();
  const navigate = useNavigate();
  const notifications = data?.data ?? [];
  const unread = unreadQuery.data?.count ?? 0;
  const selectNotification = async (notification: Notification) => {
    if (!notification.read) await actions.read.mutateAsync(notification.id);
    navigate(notification.targetUrl);
  };
  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader
        title="Notifications"
        description={`${unread} unread update${unread === 1 ? '' : 's'}`}
        action={
          unread > 0 ? (
            <Button
              variant="secondary"
              loading={actions.readAll.isPending}
              onClick={() => actions.readAll.mutate()}
            >
              <Check className="size-4" />
              Mark all read
            </Button>
          ) : undefined
        }
      />
      {isLoading && <LoadingState />}
      {isError && (
        <EmptyState
          icon={<Bell />}
          title="Notifications unavailable"
          description="We couldn’t load your notifications. Try again shortly."
        />
      )}
      {!isLoading && !notifications.length && (
        <EmptyState
          icon={<Bell />}
          title="All caught up"
          description="New likes, comments, and followers will show up here."
        />
      )}
      {notifications.length > 0 && (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {notifications.map(notification => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onSelect={selectNotification}
            />
          ))}
        </Card>
      )}
    </div>
  );
}
