import { UserRoundCheck, UsersRound } from 'lucide-react';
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
        variant={user.isFollowing ? 'secondary' : 'primary'}
        aria-pressed={user.isFollowing}
        loading={pending}
        onClick={toggle}
      >
        {showIcon &&
          !pending &&
          (user.isFollowing ? (
            <UserRoundCheck className="size-4" />
          ) : (
            <UsersRound className="size-4" />
          ))}
        {user.isFollowing ? 'Following' : 'Follow'}
      </Button>
      {action.error && follow.variables === user.id && (
        <ErrorNotice className="w-full break-words text-left" message={action.error} />
      )}
    </div>
  );
}
