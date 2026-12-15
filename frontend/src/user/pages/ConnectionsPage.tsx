import { ArrowLeft, RefreshCw, UsersRound } from 'lucide-react';
import { useRef } from 'react';
import { Link, useParams } from 'react-router';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeader,
} from '../components/ui';
import { FollowButton } from '../components/FollowButton';
import { useConnections, useUser } from '../hooks/useSocialQueries';
import { asApiError, getErrorMessage } from '../services/api/apiClient';
import { uniqueItems } from '../utils/pagination';

export function ConnectionsPage({ type }: { type: 'followers' | 'following' }) {
  const id = useParams().id ?? '';
  const profile = useUser(id);
  const connections = useConnections(id, type, { enabled: Boolean(profile.data) });
  const pagingRequest = useRef<string | null>(null);
  if (profile.isLoading) return <LoadingState label="Loading profile…" />;
  if (profile.isError && !profile.data && asApiError(profile.error).status !== 404)
    return (
      <ErrorNotice
        message={getErrorMessage(profile.error, 'Could not load this profile. Please try again.')}
        onRetry={() => void profile.refetch()}
        retrying={profile.isFetching}
      />
    );
  if (!profile.data)
    return (
      <EmptyState
        icon={<UsersRound />}
        title="Profile not found"
        description="This user may no longer be available."
      />
    );
  const people = uniqueItems(connections.data?.pages.flatMap(page => page.data) ?? []);
  const total =
    connections.data?.pages.at(-1)?.meta.total ??
    (type === 'followers' ? profile.data.followersCount : profile.data.followingCount);
  const loadMore = async () => {
    const key = `${id}/${type}`;
    if (
      pagingRequest.current === key ||
      connections.isFetching ||
      connections.isPaginationBlocked ||
      !connections.hasNextPage ||
      (connections.isError && !connections.isFetchNextPageError)
    )
      return;
    pagingRequest.current = key;
    try {
      await connections.fetchNextPage({ cancelRefetch: false });
    } finally {
      if (pagingRequest.current === key) pagingRequest.current = null;
    }
  };
  const refresh = async () => {
    const key = `${id}/${type}`;
    if (pagingRequest.current === key || connections.isFetching || connections.isPaginationBlocked)
      return;
    pagingRequest.current = key;
    try {
      await connections.refetch({ cancelRefetch: false });
    } finally {
      if (pagingRequest.current === key) pagingRequest.current = null;
    }
  };
  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <Link
        to={`/profile/${id}`}
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-600"
      >
        <ArrowLeft className="size-4" />
        Back to profile
      </Link>
      <PageHeader
        title={`${profile.data?.name ?? 'User'}’s ${type}`}
        description={`${total.toLocaleString()} ${type === 'followers' ? 'community members' : 'accounts followed'}`}
        action={
          <Button
            type="button"
            variant="secondary"
            disabled={connections.isFetching || connections.isPaginationBlocked}
            loading={connections.isRefetching}
            onClick={() => void refresh()}
            className="shrink-0"
          >
            {!connections.isRefetching && <RefreshCw className="size-4" />}
            Refresh list
          </Button>
        }
      />
      <nav aria-label="Connections" className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        {(['followers', 'following'] as const).map(tab => (
          <Link
            key={tab}
            to={`/profile/${id}/${tab}`}
            aria-current={tab === type ? 'page' : undefined}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === type
                ? 'bg-violet-50 text-violet-700'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
            }`}
          >
            {tab === 'followers' ? 'Followers' : 'Following'}
          </Link>
        ))}
      </nav>
      {profile.isError && (
        <ErrorNotice
          className="mb-4"
          message={getErrorMessage(
            profile.error,
            'Could not refresh this profile. Please try again.'
          )}
          onRetry={() => void profile.refetch()}
          retrying={profile.isFetching}
        />
      )}
      {connections.isLoading && <LoadingState label={`Loading ${type}…`} />}
      {connections.isError && !connections.isFetchNextPageError && (
        <ErrorNotice
          className="mb-4"
          message={getErrorMessage(connections.error, `Could not load ${type}. Please try again.`)}
          onRetry={() => void refresh()}
          retrying={connections.isFetching || connections.isPaginationBlocked}
        />
      )}
      {!people.length &&
      connections.data &&
      total === 0 &&
      !connections.isFetching &&
      !connections.isPaginationBlocked &&
      !connections.isError ? (
        <EmptyState
          icon={<UsersRound />}
          title={`No ${type} yet`}
          description={`This account does not have any ${type} to show.`}
        />
      ) : people.length ? (
        <>
          {people.length < total && (
            <p className="mb-3 text-sm text-slate-500">
              Showing {people.length.toLocaleString()} of {total.toLocaleString()} {type}
            </p>
          )}
          <Card className="divide-y divide-slate-100">
            {people.map(person => (
              <div key={person.id} className="flex flex-wrap items-center gap-3 p-4">
                <Link to={`/profile/${person.id}`}>
                  <Avatar src={person.avatar} name={person.name} size="lg" />
                </Link>
                <Link to={`/profile/${person.id}`} className="min-w-28 flex-1">
                  <strong className="block truncate text-sm text-slate-900">{person.name}</strong>
                  <span className="block truncate text-xs text-slate-500">@{person.username}</span>
                </Link>
                <FollowButton user={person} />
              </div>
            ))}
          </Card>
        </>
      ) : null}
      {!people.length && connections.data && connections.isFetching && (
        <LoadingState label="Updating connections…" />
      )}
      {!people.length &&
        connections.data &&
        total > 0 &&
        !connections.isFetching &&
        !connections.isPaginationBlocked &&
        !connections.isError && (
          <Card className="p-6 text-center text-sm text-slate-500">
            {connections.hasNextPage
              ? 'Load more to see the remaining accounts.'
              : 'Refresh this list to load the available accounts.'}
          </Card>
        )}
      {connections.isFetchNextPageError && (
        <ErrorNotice
          className="mt-4"
          message={getErrorMessage(
            connections.error,
            `Could not load more ${type}. Please try again.`
          )}
          onRetry={() => void loadMore()}
          retrying={connections.isFetchingNextPage || connections.isPaginationBlocked}
        />
      )}
      {connections.hasNextPage && !connections.isError && (
        <Button
          type="button"
          variant="secondary"
          className="mt-4 w-full"
          disabled={connections.isFetching || connections.isPaginationBlocked}
          loading={connections.isFetchingNextPage}
          onClick={() => void loadMore()}
        >
          {connections.isFetchingNextPage ? 'Loading more…' : `Load more ${type}`}
        </Button>
      )}
      {connections.isPaginationBlocked && !connections.isFetching && (
        <p role="status" className="mt-4 text-center text-sm text-slate-500">
          Updating connections…
        </p>
      )}
      {people.length > 0 &&
        !connections.hasNextPage &&
        !connections.isError &&
        !connections.isFetching &&
        !connections.isPaginationBlocked && (
          <p role="status" className="mt-4 text-center text-sm text-slate-500">
            You’ve reached the end of this list.
          </p>
        )}
    </div>
  );
}
