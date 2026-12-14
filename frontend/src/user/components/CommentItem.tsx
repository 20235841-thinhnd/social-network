import { Heart, Pencil, Reply, Send, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { useAuth } from '../hooks/useAuth';
import type { Comment } from '../types';
import { Avatar, Button, ErrorNotice, Modal } from './ui';
import { COMMENT_CONTENT_LIMIT, MAX_COMMENT_DEPTH } from '../constants/content';

interface CommentItemProps {
  comment: Comment;
  onReply: (id: string, content: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  onLike: (id: string, isLiked?: boolean) => Promise<unknown>;
  onEdit: (id: string, content: string) => Promise<unknown>;
  isDeleting?: (id: string) => boolean;
}

type ActionKind = 'reply' | 'delete' | 'like' | 'edit';

interface CommentTreeGuard {
  pending: ActionKind | null;
  begin: (kind: ActionKind) => boolean;
  end: () => void;
  isRunning: () => boolean;
}

function hasPendingWork(comment: Comment, isDeleting?: (id: string) => boolean): boolean {
  return Boolean(
    isDeleting?.(comment.id) || comment.replies.some(reply => hasPendingWork(reply, isDeleting))
  );
}

export function CommentItem(props: CommentItemProps) {
  const inFlight = useRef<ActionKind | null>(null);
  const [pending, setPending] = useState<ActionKind | null>(null);
  // Share the lock through the thread so deleting a parent cannot discard a reply in flight.
  const guard: CommentTreeGuard = {
    pending,
    begin: kind => {
      if (inFlight.current) return false;
      inFlight.current = kind;
      setPending(kind);
      return true;
    },
    end: () => {
      inFlight.current = null;
      setPending(null);
    },
    isRunning: () => inFlight.current !== null,
  };
  return <CommentNode {...props} guard={guard} />;
}

function CommentNode({
  comment,
  onReply,
  onDelete,
  onLike,
  onEdit,
  isDeleting,
  guard,
  ancestorDeleting = false,
  depth = 0,
}: CommentItemProps & { guard: CommentTreeGuard; ancestorDeleting?: boolean; depth?: number }) {
  const { user } = useAuth();
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editText, setEditText] = useState(comment.content);
  const replyAction = useAsyncAction();
  const deleteAction = useAsyncAction();
  const likeAction = useAsyncAction();
  const editAction = useAsyncAction();
  const own = user?.id === comment.author.id;
  const deleting =
    ancestorDeleting || guard.pending === 'delete' || hasPendingWork(comment, isDeleting);
  const busy = guard.pending !== null || deleting;
  const closeDelete = () => {
    if (!guard.isRunning() && !deleteAction.isRunning() && !hasPendingWork(comment, isDeleting))
      setDeleteOpen(false);
  };
  const closeEdit = () => {
    if (!guard.isRunning() && !editAction.isRunning() && !deleting) setEditOpen(false);
  };
  const toggleLike = async () => {
    if (busy || !guard.begin('like')) return;
    try {
      await likeAction.run(
        () => onLike(comment.id, comment.isLiked === undefined ? undefined : !comment.isLiked),
        'Could not update this like. Please try again.'
      );
    } finally {
      guard.end();
    }
  };
  const saveEdit = async () => {
    if (!own || !editText.trim() || busy || !guard.begin('edit')) return;
    try {
      const saved = await editAction.run(
        () => onEdit(comment.id, editText.trim()),
        'Could not save your comment. Your changes are still here. Please try again.'
      );
      if (saved) setEditOpen(false);
    } finally {
      guard.end();
    }
  };
  const sendReply = async () => {
    if (
      !text.trim() ||
      depth >= MAX_COMMENT_DEPTH ||
      deleting ||
      deleteOpen ||
      replyAction.isRunning() ||
      !guard.begin('reply')
    )
      return;
    try {
      const sent = await replyAction.run(
        () => onReply(comment.id, text.trim()),
        'Could not send your reply. Your draft is still here. Please try again.'
      );
      if (sent) {
        setText('');
        setReplying(false);
      }
    } finally {
      guard.end();
    }
  };
  const removeComment = async () => {
    if (
      !own ||
      deleting ||
      replyAction.isRunning() ||
      deleteAction.isRunning() ||
      !guard.begin('delete')
    )
      return;
    try {
      const removed = await deleteAction.run(
        () => onDelete(comment.id),
        'Could not delete this comment. Your comment and replies are still here. Please try again.'
      );
      if (removed) setDeleteOpen(false);
    } finally {
      guard.end();
    }
  };

  return (
    <div className="flex gap-2.5">
      <Avatar src={comment.author.avatar} name={comment.author.name} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <span className="break-words text-sm font-bold text-slate-800">
            {comment.author.name}
          </span>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-5 text-slate-600">
            {comment.content}
          </p>
          {comment.editedAt && (
            <span className="mt-1 block text-[10px] text-slate-400">Edited</span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap gap-2">
          <button
            type="button"
            aria-label={
              comment.isLiked === undefined
                ? 'Toggle comment like'
                : comment.isLiked
                  ? 'Unlike comment'
                  : 'Like comment'
            }
            aria-pressed={comment.isLiked === undefined ? 'mixed' : comment.isLiked}
            aria-busy={likeAction.pending || undefined}
            disabled={busy}
            onClick={() => void toggleLike()}
            className={`inline-flex items-center gap-1 px-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${comment.isLiked ? 'text-rose-600' : 'text-slate-500 hover:text-rose-600'}`}
          >
            <Heart
              className={`size-3 ${comment.isLiked ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            {comment.isLiked === undefined ? 'Like / Unlike' : comment.isLiked ? 'Liked' : 'Like'}
            <span>{(comment.likesCount ?? 0).toLocaleString()}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!guard.isRunning() && !deleting) setReplying(!replying);
            }}
            disabled={busy || depth >= MAX_COMMENT_DEPTH}
            aria-expanded={replying}
            title={
              depth >= MAX_COMMENT_DEPTH
                ? 'This thread has reached its maximum reply depth.'
                : undefined
            }
            className="inline-flex items-center gap-1 px-2 text-xs font-semibold text-slate-500 hover:text-violet-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Reply className="size-3" />
            Reply
          </button>
          {own && (
            <button
              type="button"
              aria-label="Edit comment"
              disabled={busy}
              onClick={() => {
                if (guard.isRunning() || deleting) return;
                setEditText(comment.content);
                editAction.clearError();
                setEditOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2 text-xs font-semibold text-slate-500 hover:text-violet-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Pencil className="size-3" />
              Edit
            </button>
          )}
          {own && (
            <button
              type="button"
              aria-label="Delete comment"
              disabled={busy}
              onClick={() => {
                if (guard.isRunning() || deleting || replyAction.isRunning()) return;
                deleteAction.clearError();
                setDeleteOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2 text-xs font-semibold text-slate-500 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="size-3" />
              Delete
            </button>
          )}
        </div>
        <ErrorNotice message={likeAction.error} className="mt-2" />
        <div hidden={!replying}>
          <form
            className="mt-2 flex gap-2"
            onSubmit={e => {
              e.preventDefault();
              void sendReply();
            }}
          >
            <input
              value={text}
              maxLength={COMMENT_CONTENT_LIMIT}
              disabled={busy}
              onChange={e => setText(e.target.value)}
              aria-label={`Write a reply to ${comment.author.name}`}
              placeholder="Write a reply…"
              className="min-w-0 flex-1 rounded-lg bg-slate-50 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-violet-200"
            />
            <Button
              type="submit"
              aria-label="Send reply"
              variant="ghost"
              loading={replyAction.pending}
              disabled={!text.trim() || busy}
              className="min-h-8 px-2 !text-violet-600"
            >
              <Send className="size-4" />
            </Button>
          </form>
          <ErrorNotice message={replyAction.error} className="mt-2" />
        </div>
        {comment.replies.map(reply => (
          <div key={reply.id} className="mt-2 pl-3">
            <CommentNode
              comment={reply}
              onReply={onReply}
              onDelete={onDelete}
              onLike={onLike}
              onEdit={onEdit}
              isDeleting={isDeleting}
              guard={guard}
              ancestorDeleting={deleting}
              depth={depth + 1}
            />
          </div>
        ))}
        <Modal
          open={editOpen && own}
          onClose={closeEdit}
          title="Edit comment"
          busy={busy || editAction.pending}
        >
          <form
            onSubmit={event => {
              event.preventDefault();
              void saveEdit();
            }}
          >
            <label className="block text-sm font-semibold text-slate-700">
              Your comment
              <textarea
                maxLength={COMMENT_CONTENT_LIMIT}
                autoFocus
                value={editText}
                disabled={busy || editAction.pending}
                onChange={event => {
                  setEditText(event.target.value);
                  editAction.clearError();
                }}
                rows={4}
                required
                className="mt-2 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:ring-4 focus:ring-violet-100"
              />
            </label>
            <ErrorNotice message={editAction.error} className="mt-3" />
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={closeEdit}
                disabled={busy || editAction.pending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy || !editText.trim()}
                loading={editAction.pending}
              >
                Save comment
              </Button>
            </div>
          </form>
        </Modal>
        <Modal
          open={deleteOpen && own}
          onClose={closeDelete}
          title="Delete this comment?"
          busy={busy || deleteAction.pending}
        >
          <p className="text-sm leading-6 text-slate-600">
            {comment.replies.length
              ? 'This comment and all its replies will be permanently removed. This action cannot be undone.'
              : 'This comment will be permanently removed. This action cannot be undone.'}
          </p>
          <ErrorNotice message={deleteAction.error} className="mt-3" />
          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={closeDelete}
              disabled={busy || deleteAction.pending}
            >
              Keep comment
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleteAction.pending || Boolean(isDeleting?.(comment.id))}
              disabled={busy}
              onClick={() => void removeComment()}
            >
              <Trash2 className="size-4" />
              Delete comment
            </Button>
          </div>
        </Modal>
      </div>
    </div>
  );
}
