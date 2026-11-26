import type { Comment } from '../types';

export function countCommentTree(comment: Comment): number {
  return 1 + comment.replies.reduce((total, reply) => total + countCommentTree(reply), 0);
}

// Keep untouched nodes intact so unrelated replies and drafts keep their identity.
export function removeCommentTree(
  comments: Comment[],
  id: string
): {
  comments: Comment[];
  removedCount: number;
} {
  let removedCount = 0;
  const remaining: Comment[] = [];
  for (const comment of comments) {
    if (comment.id === id) {
      removedCount += countCommentTree(comment);
      continue;
    }
    const nested = removeCommentTree(comment.replies, id);
    removedCount += nested.removedCount;
    remaining.push(nested.removedCount ? { ...comment, replies: nested.comments } : comment);
  }
  return { comments: removedCount ? remaining : comments, removedCount };
}
