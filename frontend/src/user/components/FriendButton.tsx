import { Check, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useFriendActions } from '../hooks/useSocialQueries';
import type { User } from '../types';
import { Button } from './ui';

export function FriendButton({ user }: { user: User }) {
  const { user: me } = useAuth();
  const { sendRequest, respond, remove } = useFriendActions();

  if (!me || me.id === user.id) return null;

  const status = user.friendshipStatus ?? 'NONE';
  const busy = sendRequest.isPending || respond.isPending || remove.isPending;

  if (status === 'FRIENDS') {
    return (
      <Button
        type="button"
        variant="secondary"
        loading={remove.isPending}
        disabled={busy}
        onClick={() => void remove.mutateAsync(user.id)}
        title="Click to unfriend"
      >
        <UserCheck className="size-4 text-emerald-600" />
        Friends
      </Button>
    );
  }

  if (status === 'PENDING_SENT') {
    return (
      <Button
        type="button"
        variant="secondary"
        loading={remove.isPending}
        disabled={busy}
        onClick={() => void remove.mutateAsync(user.id)}
      >
        <UserMinus className="size-4" />
        Cancel request
      </Button>
    );
  }

  if (status === 'PENDING_RECEIVED') {
    return (
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="primary"
          loading={respond.isPending}
          disabled={busy}
          onClick={() => void respond.mutateAsync({ requesterId: user.id, action: 'ACCEPT' })}
        >
          <Check className="size-4" />
          Accept
        </Button>
        <Button
          type="button"
          variant="ghost"
          loading={respond.isPending}
          disabled={busy}
          onClick={() => void respond.mutateAsync({ requesterId: user.id, action: 'REJECT' })}
          aria-label="Decline friend request"
        >
          <X className="size-4" />
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      variant="secondary"
      loading={sendRequest.isPending}
      disabled={busy}
      onClick={() => void sendRequest.mutateAsync(user.id)}
    >
      <UserPlus className="size-4" />
      Add friend
    </Button>
  );
}
