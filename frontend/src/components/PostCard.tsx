import { Heart, MessageCircle, MoreHorizontal, Pencil, Reply, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { usePostActions } from "../hooks/useSocialQueries";
import type { Comment, Post } from "../types";
import { Avatar, Button, Card, Modal } from "./ui";

const relativeTime = (date: string) => {
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
};

function CommentItem({
  comment,
  onReply,
}: {
  comment: Comment;
  onReply: (id: string, content: string) => void;
}) {
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  return (
    <div className="flex gap-2.5">
      <Avatar src={comment.author.avatar} name={comment.author.name} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <span className="text-sm font-bold text-slate-800">{comment.author.name}</span>
          <p className="mt-0.5 text-sm leading-5 text-slate-600">{comment.content}</p>
        </div>
        <button
          onClick={() => setReplying(!replying)}
          className="mt-1 inline-flex items-center gap-1 px-2 text-xs font-semibold text-slate-500 hover:text-violet-600"
        >
          <Reply className="size-3" />
          Reply
        </button>
        {replying && (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) {
                onReply(comment.id, text);
                setText("");
                setReplying(false);
              }
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
              placeholder="Write a reply…"
              className="min-w-0 flex-1 rounded-lg bg-slate-50 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-violet-200"
            />
            <button aria-label="Send reply" className="text-violet-600">
              <Send className="size-4" />
            </button>
          </form>
        )}
        {comment.replies.map((reply) => (
          <div key={reply.id} className="mt-2 pl-3">
            <CommentItem comment={reply} onReply={onReply} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PostCard({ post }: { post: Post }) {
  const { user } = useAuth();
  const actions = usePostActions();
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editText, setEditText] = useState(post.content);
  const ownPost = user?.id === post.author.id;
  const addComment = async (parentId?: string, content = comment) => {
    if (!content.trim()) return;
    await actions.comment.mutateAsync({ postId: post.id, content: content.trim(), parentId });
    if (!parentId) setComment("");
    setCommentsOpen(true);
  };

  return (
    <Card className="overflow-hidden">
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
            <p className="text-xs text-slate-500">
              @{post.author.username} · {relativeTime(post.createdAt)}
            </p>
          </div>
          {ownPost && (
            <div className="relative">
              <button
                aria-label="Post actions"
                onClick={() => setMenuOpen(!menuOpen)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <MoreHorizontal className="size-5" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-10 mt-1 w-36 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  <button
                    onClick={() => {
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
                      setDeleteOpen(true);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="size-4" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        <p className="mt-4 whitespace-pre-wrap text-[15px] leading-6 text-slate-700">
          {post.content}
        </p>
      </div>
      {post.image && (
        <img src={post.image} alt="Post attachment" className="max-h-[520px] w-full object-cover" />
      )}
      <div className="px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 text-xs text-slate-500">
          <span>{post.likesCount.toLocaleString()} likes</span>
          <button onClick={() => setCommentsOpen(!commentsOpen)}>
            {post.commentsCount} comments
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button
            variant="ghost"
            onClick={() => actions.like.mutate(post.id)}
            className={post.isLiked ? "!text-rose-600" : ""}
          >
            <Heart className={`size-5 ${post.isLiked ? "fill-current" : ""}`} />
            {post.isLiked ? "Liked" : "Like"}
          </Button>
          <Button variant="ghost" onClick={() => setCommentsOpen(!commentsOpen)}>
            <MessageCircle className="size-5" />
            Comment
          </Button>
        </div>
        {commentsOpen && (
          <div className="mt-3 border-t border-slate-100 pt-4">
            <div className="space-y-4">
              {post.comments.map((item) => (
                <CommentItem
                  key={item.id}
                  comment={item}
                  onReply={(id, text) => addComment(id, text)}
                />
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addComment();
              }}
              className="mt-4 flex gap-2"
            >
              <Avatar src={user?.avatar} name={user?.name ?? "User"} size="sm" />
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a comment…"
                className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200"
              />
              <button
                aria-label="Send comment"
                className="text-violet-600 disabled:opacity-40"
                disabled={!comment.trim()}
              >
                <Send className="size-5" />
              </button>
            </form>
          </div>
        )}
      </div>
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit post">
        <textarea
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          rows={5}
          className="w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-4 focus:ring-violet-100"
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setEditOpen(false)}>
            Cancel
          </Button>
          <Button
            loading={actions.update.isPending}
            onClick={async () => {
              await actions.update.mutateAsync({ id: post.id, content: editText });
              setEditOpen(false);
            }}
          >
            Save changes
          </Button>
        </div>
      </Modal>
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete this post?">
        <p className="text-sm leading-6 text-slate-600">
          This action cannot be undone. The post and its comments will be permanently removed.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
            Keep post
          </Button>
          <Button
            variant="danger"
            loading={actions.remove.isPending}
            onClick={async () => {
              await actions.remove.mutateAsync(post.id);
              setDeleteOpen(false);
            }}
          >
            <Trash2 className="size-4" />
            Delete post
          </Button>
        </div>
      </Modal>
    </Card>
  );
}
