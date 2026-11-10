import { Newspaper } from "lucide-react";
import { EmptyState, LoadingState, PageHeader } from "../components/ui";
import { PostCard } from "../components/PostCard";
import { PostComposer } from "../components/PostComposer";
import { useNewsFeed } from "../hooks/useSocialQueries";

export function HomePage() {
  const feed = useNewsFeed();
  const posts = feed.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-20 lg:pb-0">
      <PageHeader title="Your feed" description="Fresh updates from people you follow." />
      <PostComposer />
      {feed.isLoading && <LoadingState label="Gathering your feed…" />}
      {feed.isError && (
        <EmptyState
          icon={<Newspaper className="size-5" />}
          title="We couldn’t load your feed"
          description="Check your connection and try again."
        />
      )}
      {!feed.isLoading && !feed.isError && posts.length === 0 && (
        <EmptyState
          icon={<Newspaper className="size-5" />}
          title="Your feed is quiet"
          description="Follow a few people or share your first post."
        />
      )}
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      {feed.hasNextPage && (
        <button
          onClick={() => feed.fetchNextPage()}
          disabled={feed.isFetchingNextPage}
          className="w-full rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          {feed.isFetchingNextPage ? "Loading more…" : "Load more posts"}
        </button>
      )}
    </div>
  );
}
