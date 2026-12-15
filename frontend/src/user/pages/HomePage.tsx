import { ArrowRight, Newspaper, RefreshCw } from 'lucide-react';
import { useCallback, useRef } from 'react';
import { Link } from 'react-router';
import { Button, EmptyState, ErrorNotice, LoadingState, PageHeader } from '../components/ui';
import { PostCard } from '../components/PostCard';
import { PostComposer } from '../components/PostComposer';
import { useAutoLoadMore } from '../hooks/useAutoLoadMore';
import { useNewsFeed } from '../hooks/useSocialQueries';
import { getErrorMessage } from '../services/api/apiClient';
import { uniqueItems } from '../utils/pagination';

export function HomePage() {
  const feed = useNewsFeed();
  const requestGate = useRef(false);
  const posts = uniqueItems(feed.data?.pages.flatMap(page => page.data) ?? []);
  const lastPage = feed.data?.pages.at(-1);
  const runRequest = useCallback(
    async (kind: 'refresh' | 'more') => {
      if (
        requestGate.current ||
        feed.isFetching ||
        feed.isPaginationBlocked ||
        (kind === 'more' && (!feed.hasNextPage || (feed.isError && !feed.isFetchNextPageError)))
      )
        return;
      requestGate.current = true;
      try {
        if (kind === 'more') await feed.fetchNextPage({ cancelRefetch: false });
        else await feed.refetch({ cancelRefetch: false });
      } catch {
        // Query state displays failures and keeps the currently loaded pages intact.
      } finally {
        requestGate.current = false;
      }
    },
    [
      feed.isFetching,
      feed.isPaginationBlocked,
      feed.hasNextPage,
      feed.isError,
      feed.isFetchNextPageError,
      feed.fetchNextPage,
      feed.refetch,
    ]
  );
  const loadMore = useCallback(() => runRequest('more'), [runRequest]);
  const sentinelRef = useAutoLoadMore({
    ready: Boolean(feed.data),
    enabled: Boolean(feed.hasNextPage && posts.length),
    busy: feed.isFetching || feed.isPaginationBlocked,
    hasError: feed.isError,
    progress: feed.data?.pages.length ?? 0,
    loadMore,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-20 lg:pb-0">
      <PageHeader
        title="Your feed"
        description="Discover public posts and updates from your circle."
        action={
          <Button
            type="button"
            variant="ghost"
            aria-label="Refresh feed"
            disabled={feed.isFetching || feed.isPaginationBlocked}
            loading={feed.isFetching && !feed.isFetchingNextPage}
            onClick={() => void runRequest('refresh')}
            className="shrink-0 px-3"
          >
            <RefreshCw className="size-4" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        }
      />
      {feed.isPaginationBlocked && (
        <p role="status" className="text-sm text-slate-500">
          Updating feed…
        </p>
      )}
      <PostComposer />
      {feed.isLoading && (
        <div role="status">
          <LoadingState label="Gathering your feed…" />
        </div>
      )}
      {feed.isError && !feed.isFetchNextPageError && (
        <ErrorNotice
          message={getErrorMessage(
            feed.error,
            feed.data
              ? 'Could not refresh your feed. Your existing posts are still here. Please try again.'
              : 'Could not load your feed. Please try again.'
          )}
          onRetry={() => void runRequest('refresh')}
          retrying={feed.isFetching || feed.isPaginationBlocked}
        />
      )}
      {!feed.isLoading && !feed.isError && posts.length === 0 && (
        <div className="space-y-4 text-center">
          <EmptyState
            icon={<Newspaper className="size-5" />}
            title="Your feed is quiet"
            description="Follow a few people or share your first post."
          />
          <Link
            to="/search"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-100"
          >
            Discover people
            <ArrowRight className="size-4" />
          </Link>
        </div>
      )}
      {posts.map(post => (
        <PostCard key={post.id} post={post} />
      ))}
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
      {feed.isFetchNextPageError && (
        <ErrorNotice
          message={getErrorMessage(feed.error, 'Could not load more posts. Please try again.')}
          onRetry={() => void loadMore()}
          retrying={feed.isFetching || feed.isPaginationBlocked}
        />
      )}
      {feed.hasNextPage && !feed.isFetchNextPageError && (
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={
            feed.isFetching ||
            feed.isPaginationBlocked ||
            (feed.isError && !feed.isFetchNextPageError)
          }
          aria-busy={feed.isFetchingNextPage || undefined}
          className="w-full rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          {feed.isFetchingNextPage ? 'Loading more…' : 'Load more posts'}
        </button>
      )}
      {feed.isFetchingNextPage && (
        <p role="status" className="text-center text-sm text-slate-500">
          Loading more posts…
        </p>
      )}
      {posts.length > 0 &&
        lastPage?.meta.hasMore === false &&
        !feed.isFetching &&
        !feed.isPaginationBlocked &&
        !feed.isError && (
          <p role="status" className="py-3 text-center text-sm text-slate-500">
            You're all caught up.
          </p>
        )}
    </div>
  );
}
