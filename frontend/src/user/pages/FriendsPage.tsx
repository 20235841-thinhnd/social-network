import { MessageCircle, UserPlus, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { FriendButton } from '../components/FriendButton';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeader,
} from '../components/ui';
import {
  useFriendRequests,
  useFriends,
  useStartConversation,
} from '../hooks/useSocialQueries';
import { getErrorMessage } from '../services/api/apiClient';

export function FriendsPage() {
  const [tab, setTab] = useState<'friends' | 'requests'>('friends');
  const navigate = useNavigate();
  const friendsQuery = useFriends();
  const requestsQuery = useFriendRequests();
  const startConversation = useStartConversation();

  const friends = friendsQuery.data ?? [];
  const incoming = requestsQuery.data?.incoming ?? [];
  const outgoing = requestsQuery.data?.outgoing ?? [];

  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader
        title="Friends"
        description="Manage your friends and incoming friend requests."
      />

      <nav className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('friends')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'friends'
              ? 'bg-violet-50 text-violet-700'
              : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
          }`}
        >
          Friends ({friends.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'requests'
              ? 'bg-violet-50 text-violet-700'
              : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
          }`}
        >
          Requests
          {incoming.length > 0 && (
            <span className="grid min-w-5 place-items-center rounded-full bg-rose-500 px-1.5 text-[10px] text-white">
              {incoming.length}
            </span>
          )}
        </button>
      </nav>

      {tab === 'friends' && (
        <>
          {friendsQuery.isLoading && <LoadingState label="Loading friends…" />}
          {friendsQuery.isError && (
            <ErrorNotice
              message={getErrorMessage(friendsQuery.error, 'Could not load friends.')}
              onRetry={() => void friendsQuery.refetch()}
            />
          )}
          {!friendsQuery.isLoading && !friendsQuery.isError && friends.length === 0 && (
            <EmptyState
              icon={<UsersRound className="size-5" />}
              title="No friends yet"
              description="Search for people to send friend requests and connect."
              action={
                <Link to="/search">
                  <Button type="button">Find people</Button>
                </Link>
              }
            />
          )}
          <div className="space-y-3">
            {friends.map(friend => (
              <Card key={friend.id} className="flex flex-wrap items-center gap-3 p-4">
                <Link to={`/profile/${friend.id}`}>
                  <Avatar src={friend.avatar} name={friend.name} size="lg" />
                </Link>
                <Link to={`/profile/${friend.id}`} className="min-w-0 flex-1">
                  <h2 className="truncate font-bold text-slate-900">{friend.name}</h2>
                  <p className="text-sm text-slate-500">@{friend.username}</p>
                </Link>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      void startConversation.mutateAsync(friend.id).then(conv => {
                        navigate(`/messages?conversationId=${encodeURIComponent(conv.id)}`);
                      })
                    }
                  >
                    <MessageCircle className="size-4" />
                    Message
                  </Button>
                  <FriendButton user={friend} />
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === 'requests' && (
        <div className="space-y-6">
          {requestsQuery.isLoading && <LoadingState label="Loading friend requests…" />}
          {requestsQuery.isError && (
            <ErrorNotice
              message={getErrorMessage(requestsQuery.error, 'Could not load friend requests.')}
              onRetry={() => void requestsQuery.refetch()}
            />
          )}

          {!requestsQuery.isLoading && !requestsQuery.isError && (
            <>
              <section className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                  Incoming ({incoming.length})
                </h2>
                {incoming.length === 0 ? (
                  <EmptyState
                    icon={<UserPlus className="size-5" />}
                    title="No incoming requests"
                    description="When someone sends you a friend request, it will appear here."
                  />
                ) : (
                  incoming.map(req => (
                    <Card key={req.id} className="flex flex-wrap items-center gap-3 p-4">
                      <Link to={`/profile/${req.user.id}`}>
                        <Avatar src={req.user.avatar} name={req.user.name} size="lg" />
                      </Link>
                      <Link to={`/profile/${req.user.id}`} className="min-w-0 flex-1">
                        <h3 className="truncate font-bold text-slate-900">{req.user.name}</h3>
                        <p className="text-sm text-slate-500">@{req.user.username}</p>
                      </Link>
                      <FriendButton user={req.user} />
                    </Card>
                  ))
                )}
              </section>

              {outgoing.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                    Sent requests ({outgoing.length})
                  </h2>
                  {outgoing.map(req => (
                    <Card key={req.id} className="flex flex-wrap items-center gap-3 p-4">
                      <Link to={`/profile/${req.user.id}`}>
                        <Avatar src={req.user.avatar} name={req.user.name} size="lg" />
                      </Link>
                      <Link to={`/profile/${req.user.id}`} className="min-w-0 flex-1">
                        <h3 className="truncate font-bold text-slate-900">{req.user.name}</h3>
                        <p className="text-sm text-slate-500">@{req.user.username}</p>
                      </Link>
                      <FriendButton user={req.user} />
                    </Card>
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
