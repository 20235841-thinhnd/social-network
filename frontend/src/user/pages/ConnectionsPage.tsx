import { UsersRound } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Avatar, Card, EmptyState, ErrorNotice, LoadingState, PageHeader } from '../components/ui';
import { FollowButton } from '../components/FollowButton';
import { useConnections, useUser } from '../hooks/useSocialQueries';
import { asApiError, getErrorMessage } from '../services/api/apiClient';

export function ConnectionsPage({ type }: { type: 'followers' | 'following' }) {
  const id = useParams().id ?? '';
  const profile = useUser(id);
  const connections = useConnections(id, type);
  if (profile.isLoading || connections.isLoading)
    return <LoadingState label={`Loading ${type}…`} />;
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
  const people = connections.data ?? [];
  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader
        title={`${profile.data?.name ?? 'User'}’s ${type}`}
        description={
          connections.data
            ? `${people.length} ${type === 'followers' ? 'community members' : 'accounts followed'}`
            : undefined
        }
      />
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
      {connections.isError && (
        <ErrorNotice
          className="mb-4"
          message={getErrorMessage(connections.error, `Could not load ${type}. Please try again.`)}
          onRetry={() => void connections.refetch()}
          retrying={connections.isFetching}
        />
      )}
      {!people.length && !connections.isError ? (
        <EmptyState
          icon={<UsersRound />}
          title={`No ${type} yet`}
          description={`This account does not have any ${type} to show.`}
        />
      ) : people.length ? (
        <Card className="divide-y divide-slate-100">
          {people.map(person => (
            <div key={person.id} className="flex items-center gap-3 p-4">
              <Link to={`/profile/${person.id}`}>
                <Avatar src={person.avatar} name={person.name} size="lg" />
              </Link>
              <Link to={`/profile/${person.id}`} className="min-w-0 flex-1">
                <strong className="block truncate text-sm text-slate-900">{person.name}</strong>
                <span className="block truncate text-xs text-slate-500">@{person.username}</span>
              </Link>
              <FollowButton user={person} />
            </div>
          ))}
        </Card>
      ) : null}
    </div>
  );
}
