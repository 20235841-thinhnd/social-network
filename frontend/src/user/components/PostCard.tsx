import {
  Bookmark,
  BookmarkCheck,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { useDeleteComment, usePostActions } from '../hooks/useSocialQueries';
import { useAsyncAction } from '../hooks/useAsyncAction';
import type { Post, PostPrivacy } from '../types';
import { CommentItem } from './CommentItem';
import { ReportPostDialog } from './ReportPostDialog';
import { Avatar, Button, Card, ErrorNotice, Modal } from './ui';
import { PostPrivacyBadge, PostPrivacySelect } from './PostPrivacyControl';
import { ImageWithFallback } from './ImageWithFallback';
import { useCommentActions } from '../hooks/useCommentActions';
import { useBookmarks } from '../hooks/useBookmarks';
import { SharePostDialog } from './SharePostDialog';
import { COMMENT_CONTENT_LIMIT, POST_CONTENT_LIMIT } from '../constants/content';

const relativeTime = (date: string) => {
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
};

export function PostCard({
  post,
  commentsInitiallyOpen = false,
}: {
  post: Post;
  commentsInitiallyOpen?: boolean;
}) {
  const { user } = useAuth();
  const actions = usePostActions();
  const removeComment = useDeleteComment();
  const commentActions = useCommentActions();
  const bookmarks = useBookmarks();
  const saved = bookmarks.isSaved(post.id);
  const [commentsOpen, setCommentsOpen] = useState(commentsInitiallyOpen);
  const [comment, setComment] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [editText, setEditText] = useState(post.content);
  const [editPrivacy, setEditPrivacy] = useState<PostPrivacy>(post.privacy ?? 'PUBLIC');
  const likeAction = useAsyncAction();
  const commentAction = useAsyncAction();
  const editAction = useAsyncAction();
  const deleteAction = useAsyncAction();
  const ownPost = user?.id === post.author.id;
  const addComment = async () => {
    if (!comment.trim()) return;
    const sent = await commentAction.run(
      () => actions.comment.mutateAsync({ postId: post.id, content: comment.trim() }),
      'Could not send your comment. Your draft is still here. Please try again.'
    );
    if (sent) setComment('');
  };
  const toggleLike = () =>
    likeAction.run(
      () => actions.like.mutateAsync(post.id),
      'Could not update your like. Please try again.'
    );
  const closeEdit = () => {
    if (!editAction.isRunning()) setEditOpen(false);
  };
  const closeDelete = () => {
    if (!deleteAction.isRunning()) setDeleteOpen(false);
  };

  return (
    <Card className="scroll-mt-24 overflow-hidden" id={`post-${post.id}`}>
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Link to={`/profile/${post.author.id}`}>
            <Avatar src={post.author.avatar} name={post.author.name} />
          </Link>
          <div className="min-w-0 flex-1">
            <Link
              to={`/profile/${post.author.id}`}
              className="font-bold text-slate-900 hover:text-violet-700"
            >
              {post.author.name}
            </Link>
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-500">
              <span className="max-w-full truncate">@{post.author.username}</span>
              <span aria-hidden="true">·</span>
              <Link
                to={`/posts/${post.id}`}
                aria-label={`Open post by ${post.author.name}`}
                className="hover:text-violet-700"
              >
                <time dateTime={post.createdAt}>{relativeTime(post.createdAt)}</time>
              </Link>
              <span aria-hidden="true">·</span>
              <PostPrivacyBadge privacy={post.privacy} />
            </p>
          </div>
          {user && (
            <div className="relative">
              <button
                aria-label="Post actions"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <MoreHorizontal className="size-5" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-10 mt-1 w-36 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  {ownPost ? (
                    <>
                      <button
                        onClick={() => {
                          setEditText(post.content);
                          setEditPrivacy(post.privacy ?? 'PUBLIC');
                          editAction.clearError();
                          setEditOpen(true);
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-50"
                      >
                        <Pencil className="size-4" />
                        Edit post
                      </button>
                      <button
                        onClick={() => {
                          deleteAction.clearError();
                          setDeleteOpen(true);
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="size-4" />
                        Delete
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setReportOpen(true);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                    >
                      <Flag className="size-4" />
                      Report post
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <p className="mt-4 whitespace-pre-wrap break-words text-[15px] leading-6 text-slate-700">
          {post.content}
        </p>
      </div>
      {post.image && (
        <ImageWithFallback
          src={post.image}
          alt="Post attachment"
          className="max-h-[520px] w-full object-cover"
        />
      )}
      {post.video && (
        <video src={post.video} controls preload="metadata" className="max-h-[520px] w-full" />
      )}
      <div className="px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 text-xs text-slate-500">
          <span>{post.likesCount.toLocaleString()} likes</span>
          <button
            onClick={() => setCommentsOpen(!commentsOpen)}
            disabled={actions.comment.isPending || removeComment.isPending}
          >
            {post.commentsCount} comments
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1 pt-2 sm:gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              void toggleLike();
            }}
            loading={likeAction.pending || actions.like.isLikePending(post.id)}
            aria-pressed={post.isLiked}
            className={`min-w-0 flex-col gap-1 px-1 text-xs sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${post.isLiked ? '!text-rose-600' : ''}`}
          >
            <Heart className={`size-5 ${post.isLiked ? 'fill-current' : ''}`} />
            {post.isLiked ? 'Liked' : 'Like'}
          </Button>
          <Button
            variant="ghost"
            onClick={() => setCommentsOpen(!commentsOpen)}
            disabled={actions.comment.isPending || removeComment.isPending}
            className="min-w-0 flex-col gap-1 px-1 text-xs sm:flex-row sm:gap-2 sm:px-3 sm:text-sm"
          >
            <MessageCircle className="size-5" />
            Comment
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShareOpen(true)}
            aria-label="Share post"
            aria-haspopup="dialog"
            className="min-w-0 flex-col gap-1 px-1 text-xs sm:flex-row sm:gap-2 sm:px-3 sm:text-sm"
          >
            <Share2 className="size-5" />
            Share
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => bookmarks.toggle(post)}
            aria-label={saved ? 'Unsave post' : 'Save post'}
            aria-pressed={saved}
            className={`min-w-0 flex-col gap-1 px-1 text-xs sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${saved ? '!text-violet-700' : ''}`}
          >
            {saved ? <BookmarkCheck className="size-5" /> : <Bookmark className="size-5" />}
            {saved ? 'Saved' : 'Save'}
          </Button>
        </div>
        <ErrorNotice message={likeAction.error} className="mt-2" />
        <div hidden={!commentsOpen} className="mt-3 border-t border-slate-100 pt-4">
          <div className="space-y-4">
            {post.comments.map(item => (
              <CommentItem
                key={item.id}
                comment={item}
                onReply={(id, text) =>
                  actions.comment.mutateAsync({ postId: post.id, content: text, parentId: id })
                }
                onDelete={id => removeComment.mutateAsync(id)}
                onLike={commentActions.like}
                onEdit={commentActions.edit}
                isDeleting={id => removeComment.isDeleting(id) || commentActions.isPending(id)}
              />
            ))}
          </div>
          <form
            onSubmit={e => {
              e.preventDefault();
              void addComment();
            }}
            className="mt-4 flex gap-2"
          >
            <Avatar src={user?.avatar} name={user?.name ?? 'User'} size="sm" />
            <input
              value={comment}
              maxLength={COMMENT_CONTENT_LIMIT}
              aria-label="Write a comment"
              disabled={commentAction.pending}
              onChange={e => setComment(e.target.value)}
              placeholder="Write a comment…"
              className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200"
            />
            <Button
              type="submit"
              aria-label="Send comment"
              variant="ghost"
              className="min-h-8 px-2 !text-violet-600"
              loading={commentAction.pending}
              disabled={!comment.trim()}
            >
              <Send className="size-5" />
            </Button>
          </form>
          <ErrorNotice message={commentAction.error} className="mt-2" />
        </div>
      </div>
      <Modal open={editOpen} onClose={closeEdit} title="Edit post" busy={editAction.pending}>
        <PostPrivacySelect
          value={editPrivacy}
          onChange={setEditPrivacy}
          disabled={editAction.pending}
        />
        <textarea
          aria-label="Post content"
          maxLength={POST_CONTENT_LIMIT}
          autoFocus
          value={editText}
          onChange={e => setEditText(e.target.value)}
          rows={5}
          disabled={editAction.pending}
          className="mt-4 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-4 focus:ring-violet-100"
        />
        <ErrorNotice message={editAction.error} className="mt-3" />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={closeEdit} disabled={editAction.pending}>
            Cancel
          </Button>
          <Button
            loading={editAction.pending}
            disabled={!editText.trim() && !post.image && !post.video}
            onClick={async () => {
              const saved = await editAction.run(
                () =>
                  actions.update.mutateAsync({
                    id: post.id,
                    content: editText,
                    ...(editPrivacy === (post.privacy ?? 'PUBLIC') ? {} : { privacy: editPrivacy }),
                  }),
                'Could not save this post. Your changes are still here. Please try again.'
              );
              if (saved) setEditOpen(false);
            }}
          >
            Save changes
          </Button>
        </div>
      </Modal>
      <Modal
        open={deleteOpen}
        onClose={closeDelete}
        title="Delete this post?"
        busy={deleteAction.pending}
      >
        <p className="text-sm leading-6 text-slate-600">
          This action cannot be undone. The post and its comments will be permanently removed.
        </p>
        <ErrorNotice message={deleteAction.error} className="mt-3" />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={closeDelete} disabled={deleteAction.pending}>
            Keep post
          </Button>
          <Button
            variant="danger"
            loading={deleteAction.pending}
            onClick={async () => {
              const removed = await deleteAction.run(
                () => actions.remove.mutateAsync(post.id),
                'Could not delete this post. Please try again.'
              );
              if (removed) setDeleteOpen(false);
            }}
          >
            <Trash2 className="size-4" />
            Delete post
          </Button>
        </div>
      </Modal>
      {shareOpen && <SharePostDialog post={post} onClose={() => setShareOpen(false)} />}
      {!ownPost && user && (
        <ReportPostDialog
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          postId={post.id}
          authorName={post.author.name}
        />
      )}
    </Card>
  );
}
