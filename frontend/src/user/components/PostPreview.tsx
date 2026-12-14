import { Link } from 'react-router';
import type { Post } from '../types';
import { Avatar } from './ui';
import { ImageWithFallback } from './ImageWithFallback';
import { PostPrivacyBadge } from './PostPrivacyControl';

export function PostPreview({
  post,
  compact = true,
  linkToAuthor = false,
}: {
  post: Post;
  compact?: boolean;
  linkToAuthor?: boolean;
}) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center gap-3 p-4">
        <Avatar src={post.author.avatar} name={post.author.name} />
        <div className="min-w-0 flex-1">
          {linkToAuthor ? (
            <Link
              to={`/profile/${post.author.id}`}
              className="block truncate text-sm font-bold text-slate-900 hover:text-violet-700"
            >
              {post.author.name}
            </Link>
          ) : (
            <p className="truncate text-sm font-bold text-slate-900">{post.author.name}</p>
          )}
          <p className="truncate text-xs text-slate-500">@{post.author.username}</p>
          <div className="mt-1 text-xs text-slate-500">
            <PostPrivacyBadge privacy={post.privacy} />
          </div>
        </div>
      </div>
      {post.content && (
        <div className="px-4 pb-4">
          <p
            className={`whitespace-pre-wrap break-words text-sm leading-6 text-slate-700 [overflow-wrap:anywhere] ${compact ? 'line-clamp-4' : ''}`}
          >
            {post.content}
          </p>
        </div>
      )}
      {post.image && (
        <ImageWithFallback
          src={post.image}
          alt="Post attachment"
          className={`${compact ? 'max-h-48' : 'max-h-96'} w-full object-cover`}
        />
      )}
      {post.video && (
        <video
          src={post.video}
          controls
          preload="metadata"
          className={`${compact ? 'max-h-48' : 'max-h-96'} w-full`}
        />
      )}
    </div>
  );
}
