import { ArrowLeft, FileQuestion, RefreshCw } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Button, EmptyState, ErrorNotice, LoadingState, PageHeader } from '../components/ui';
import { PostCard } from '../components/PostCard';
import { usePost } from '../hooks/useSocialQueries';
import { asApiError, getErrorMessage } from '../services/api/apiClient';

export function PostPage() {
  const id = useParams().id ?? '';
  const post = usePost(id);
  const status = post.isError ? asApiError(post.error).status : 0;
  const unavailable = [400, 403, 404].includes(status) || post.data === null;

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-20 lg:pb-0">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-600"
      >
        <ArrowLeft className="size-4" />
        Back to feed
      </Link>
      <PageHeader
        title="Post"
        action={
          <Button
            variant="secondary"
            loading={post.isFetching}
            onClick={() => void post.refetch()}
            aria-label="Refresh post"
          >
            {!post.isFetching && <RefreshCw className="size-4" />}
            Refresh
          </Button>
        }
      />
      {post.isLoading ? (
        <LoadingState label="Loading post…" />
      ) : unavailable ? (
        <EmptyState
          icon={<FileQuestion />}
          title="Post unavailable"
          description="This post may have been deleted, hidden, or shared with a different audience."
        />
      ) : (
        <>
          {post.isError && (
            <ErrorNotice
              message={getErrorMessage(post.error, 'Could not load this post. Please try again.')}
              onRetry={() => void post.refetch()}
              retrying={post.isFetching}
            />
          )}
          {post.data && <PostCard key={post.data.id} post={post.data} commentsInitiallyOpen />}
        </>
      )}
    </div>
  );
}
