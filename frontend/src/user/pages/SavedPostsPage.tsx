import { ArrowRight, Bookmark, BookmarkCheck, Search, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PostPreview } from '../components/PostPreview';
import { SharePostDialog } from '../components/SharePostDialog';
import { Button, Card, EmptyState, Input, PageHeader } from '../components/ui';
import { useBookmarks } from '../hooks/useBookmarks';
import type { Post } from '../types';

export function SavedPostsPage() {
  const { savedPosts, remove } = useBookmarks();
  const [query, setQuery] = useState('');
  const [sharePost, setSharePost] = useState<Post | null>(null);
  const search = query.trim().toLocaleLowerCase();
  const visible = savedPosts.filter(({ post }) =>
    [post.content, post.author.name, post.author.username].some(value =>
      value.toLocaleLowerCase().includes(search)
    )
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-20 lg:pb-0">
      <PageHeader
        title="Saved posts"
        description="Keep the posts you want to come back to."
        action={
          <span className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-700">
            <Bookmark className="size-4" />
            <span aria-label={`${savedPosts.length} saved posts`}>{savedPosts.length}</span>
          </span>
        }
      />
      {savedPosts.length === 0 ? (
        <div className="space-y-4 text-center">
          <EmptyState
            icon={<Bookmark className="size-6" />}
            title="Your favorites belong here"
            description="Tap Save on a post to keep it in this collection. Only you can see what you save."
          />
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-100"
          >
            Explore your feed
            <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400" />
            <Input
              type="search"
              aria-label="Search saved posts"
              placeholder="Search your saved posts"
              value={query}
              onChange={event => setQuery(event.target.value)}
              className="pl-10"
            />
          </div>
          <p role="status" className="text-xs text-slate-500">
            {visible.length} {visible.length === 1 ? 'post' : 'posts'}
            {search ? ' found' : ' saved'}
          </p>
          {visible.length === 0 && (
            <div className="space-y-3 text-center">
              <EmptyState
                icon={<Search className="size-5" />}
                title="No saved posts found"
                description="Try a different name or a few words from the post."
              />
              <Button type="button" variant="ghost" onClick={() => setQuery('')}>
                Clear search
              </Button>
            </div>
          )}
          {visible.map(({ post, savedAt }) => (
            <Card key={post.id} className="p-4 sm:p-5">
              <PostPreview post={post} compact={false} linkToAuthor />
              <p className="mt-3 text-xs text-slate-400">
                Saved{' '}
                {new Date(savedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}
              </p>
              <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                <Button type="button" variant="ghost" onClick={() => setSharePost(post)}>
                  <Share2 className="size-4" />
                  Share
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  aria-label={`Remove saved post by ${post.author.name}`}
                  onClick={() => remove(post.id)}
                >
                  <BookmarkCheck className="size-4" />
                  Remove
                </Button>
              </div>
            </Card>
          ))}
        </>
      )}
      {sharePost && <SharePostDialog post={sharePost} onClose={() => setSharePost(null)} />}
    </div>
  );
}
