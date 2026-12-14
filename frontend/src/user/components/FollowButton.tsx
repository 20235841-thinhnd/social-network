import { Clock, UserRoundCheck, UsersRound } from 'lucide-react';
import { useEffect } from 'react';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { useAuth } from '../hooks/useAuth';
import { useFollow } from '../hooks/useSocialQueries';
import type { User } from '../types';
import { Button, ErrorNotice } from './ui';

export function FollowButton({
  user,
  showIcon = false,
  className = '',
}: {
  user: User;
  showIcon?: boolean;
  className?: string;
}) {
  const { user: me } = useAuth();
  const follow = useFollow();
  const action = useAsyncAction();
  useEffect(() => action.clearError(), [user.id, action.clearError]);

  if (!me || me.id === user.id) return null;

  const isFollowing = Boolean(user.isFollowing);
  const isRequested = !isFollowing && Boolean(user.followRequestPending);
  const pending =
    (action.pending && follow.variables === user.id) || follow.isFollowingPending(user.id);
  const toggle = () => {
    if (action.isRunning() || follow.isFollowingPending(user.id)) return;
    void action.run(
      () => follow.mutateAsync(user.id),
      'Could not update your follow. Please try again.'
    );
  };

  return (
    <div className={`flex max-w-44 shrink-0 flex-col items-end gap-2 ${className}`}>
      <Button
        type="button"
        variant={isFollowing || isRequested ? 'secondary' : 'primary'}
        aria-pressed={isFollowing || isRequested}
        loading={pending}
        onClick={toggle}
      >
        {showIcon &&
          !pending &&
          (isFollowing ? (
            <UserRoundCheck className="size-4" />
          ) : isRequested ? (
            <Clock className="size-4" />
          ) : (
            <UsersRound className="size-4" />
          ))}
        {isFollowing ? 'Following' : isRequested ? 'Requested' : 'Follow'}
      </Button>
      {action.error && follow.variables === user.id && (
        <ErrorNotice className="w-full break-words text-left" message={action.error} />
      )}
    </div>
  );
}
