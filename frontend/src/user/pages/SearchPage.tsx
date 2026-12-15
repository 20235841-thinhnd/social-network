import { Search, UserSearch } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Avatar,
  Card,
  EmptyState,
  ErrorNotice,
  Input,
  LoadingState,
  PageHeader,
} from '../components/ui';
import { FollowButton } from '../components/FollowButton';
import { FriendButton } from '../components/FriendButton';
import { useSearchUsers } from '../hooks/useSocialQueries';
import { getErrorMessage } from '../services/api/apiClient';

export function SearchPage() {
  const [query, setQuery] = useState('');
  const hasQuery = query.trim().length > 0;
  const results = useSearchUsers(query);
  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader
        title="Discover people"
        description="Find friends, creators, and new perspectives."
      />
      <div className="relative mb-6">
        <Search className="absolute left-4 top-3.5 size-5 text-slate-400" />
        <Input
          autoFocus
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by name or username"
          className="h-12 pl-12"
        />
      </div>
      {!hasQuery && (
        <EmptyState
          icon={<UserSearch className="size-5" />}
          title="Who are you looking for?"
          description="Start typing a name or username to search the community."
        />
      )}
      {results.isLoading && <LoadingState label="Searching people…" />}
      {hasQuery && results.isError && (
        <ErrorNotice
          className="mb-4"
          message={getErrorMessage(results.error, 'Could not search people. Please try again.')}
          onRetry={() => void results.refetch()}
          retrying={results.isFetching}
        />
      )}
      {hasQuery && !results.isError && results.data?.length === 0 && (
        <EmptyState
          icon={<UserSearch className="size-5" />}
          title="No people found"
          description={`We couldn't find anyone matching “${query}”.`}
        />
      )}
      <div className="space-y-3">
        {results.data?.map(user => (
          <Card key={user.id} className="flex flex-wrap items-center gap-3 p-4">
            <Link to={`/profile/${user.id}`}>
              <Avatar src={user.avatar} name={user.name} size="lg" />
            </Link>
            <Link to={`/profile/${user.id}`} className="min-w-28 flex-1">
              <h2 className="truncate font-bold text-slate-900">{user.name}</h2>
              <p className="truncate text-sm text-slate-500">@{user.username}</p>
              <p className="mt-1 truncate text-xs text-slate-500">{user.bio}</p>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <FriendButton user={user} />
              <FollowButton user={user} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
