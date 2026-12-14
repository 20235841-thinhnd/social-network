import { Bell, Check, UserCheck, UserPlus, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { NotificationItem } from '../components/notifications/NotificationItem';
import { Avatar, Button, Card, EmptyState, LoadingState, PageHeader } from '../components/ui';
import {
  useFollowRequests,
  useNotificationActions,
  useNotifications,
  useRespondFollowRequest,
  useUnreadNotificationCount,
} from '../hooks/useSocialQueries';
import type { Notification } from '../types';

export function NotificationsPage() {
  const { data, isLoading, isError } = useNotifications();
  const requestsQuery = useFollowRequests();
  const respondRequest = useRespondFollowRequest();
  const actions = useNotificationActions();
  const unreadQuery = useUnreadNotificationCount();
  const navigate = useNavigate();
  const notifications = data?.data ?? [];
  const followRequests = requestsQuery.data ?? [];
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
      {followRequests.length > 0 && (
        <section aria-label="Follow requests" className="mb-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <UserPlus className="size-4 text-violet-600" />
            <h2>Follow requests ({followRequests.length})</h2>
          </div>
          <Card className="divide-y divide-slate-100 overflow-hidden">
            {followRequests.map(request => {
              const busy =
                (respondRequest.accept.isPending &&
                  respondRequest.accept.variables === request.id) ||
                (respondRequest.reject.isPending &&
                  respondRequest.reject.variables === request.id);
              return (
                <div key={request.id} className="flex items-center gap-3 p-4">
                  <Link to={`/profile/${request.requester.id}`}>
                    <Avatar src={request.requester.avatar} name={request.requester.name} />
                  </Link>
                  <Link to={`/profile/${request.requester.id}`} className="min-w-0 flex-1">
                    <strong className="block truncate text-sm text-slate-900">
                      {request.requester.name}
                    </strong>
                    <span className="block truncate text-xs text-slate-500">
                      @{request.requester.username} wants to follow you
                    </span>
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      disabled={busy}
                      loading={
                        respondRequest.accept.isPending &&
                        respondRequest.accept.variables === request.id
                      }
                      onClick={() => respondRequest.accept.mutate(request.id)}
                      className="min-h-9 px-3 text-xs"
                    >
                      <UserCheck className="size-3.5" />
                      Accept
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy}
                      loading={
                        respondRequest.reject.isPending &&
                        respondRequest.reject.variables === request.id
                      }
                      onClick={() => respondRequest.reject.mutate(request.id)}
                      className="min-h-9 px-3 text-xs"
                    >
                      <X className="size-3.5" />
                      Decline
                    </Button>
                  </div>
                </div>
              );
            })}
          </Card>
        </section>
      )}
      {isLoading && <LoadingState />}
      {isError && (
        <EmptyState
          icon={<Bell />}
          title="Notifications unavailable"
          description="We couldn’t load your notifications. Try again shortly."
        />
      )}
      {!isLoading && !notifications.length && !followRequests.length && (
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
