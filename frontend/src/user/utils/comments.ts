import type { Comment } from '../types';

export function findComment(comments: Comment[], id: string): Comment | undefined {
  for (const comment of comments) {
    if (comment.id === id) return comment;
    const nested = findComment(comment.replies, id);
    if (nested) return nested;
  }
}

export function updateCommentTree(
  comments: Comment[],
  id: string,
  update: (comment: Comment) => Comment
): Comment[] {
  let changed = false;
  const result = comments.map(comment => {
    if (comment.id === id) {
      changed = true;
      return update(comment);
    }
    const replies = updateCommentTree(comment.replies, id, update);
    if (replies === comment.replies) return comment;
    changed = true;
    return { ...comment, replies };
  });
  return changed ? result : comments;
}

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
