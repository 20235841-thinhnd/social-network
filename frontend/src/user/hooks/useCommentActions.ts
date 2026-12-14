import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import type { Comment, CommentLikeResult } from '../types';
import { commentsApi } from '../services/api/comments.api';
import { updateCommentTree } from '../utils/comments';
import { useAuth } from './useAuth';
import {
  cancelSocialReads,
  confirmCommentEdit,
  confirmCommentLike,
  captureSocialScope,
  isCurrentSocialScope,
  shareSocialRequest,
  updateCachedPosts,
  type SocialScope,
} from './socialCache';

type Variables = { id: string; actorId: string; scope: SocialScope } & (
  { kind: 'like'; isLiked?: boolean } | { kind: 'edit'; content: string }
);

export function useCommentActions() {
  const client = useQueryClient();
  const { user } = useAuth();
  const pending = useMutationState({
    filters: { mutationKey: ['comments', 'write'], status: 'pending' },
    select: mutation => mutation.state.variables as Variables | undefined,
  });
  const mutation = useMutation({
    mutationKey: ['comments', 'write'],
    retry: false,
    mutationFn: (variables: Variables): Promise<Comment | CommentLikeResult> => {
      if (!isCurrentSocialScope(client, variables.scope))
        return Promise.reject({ status: 409, message: 'Your account changed. Please try again.' });
      return variables.kind === 'like'
        ? commentsApi.like(variables.id, variables.isLiked)
        : commentsApi.update(variables.id, variables.content);
    },
    onSuccess: async (result, variables) => {
      if (!isCurrentSocialScope(client, variables.scope)) return;
      await cancelSocialReads(client);
      if (!isCurrentSocialScope(client, variables.scope)) return;
      if (variables.kind === 'like')
        confirmCommentLike(client, variables.id, (result as CommentLikeResult).isLiked);
      else confirmCommentEdit(client, result as Comment);
      updateCachedPosts(client, post => {
        const comments = updateCommentTree(post.comments, variables.id, comment => {
          if (variables.kind === 'like') {
            const liked = result as CommentLikeResult;
            return { ...comment, likesCount: liked.likesCount, isLiked: liked.isLiked };
          }
          const updated = result as Comment;
          return { ...comment, content: updated.content, editedAt: updated.editedAt };
        });
        return comments === post.comments ? post : { ...post, comments };
      });
    },
  });
  const run = (
    action:
      | { kind: 'like'; id: string; isLiked?: boolean }
      | { kind: 'edit'; id: string; content: string }
  ) => {
    if (!user) return Promise.reject({ status: 401, message: 'Sign in before trying again.' });
    const variables: Variables = { ...action, actorId: user.id, scope: captureSocialScope(client) };
    return shareSocialRequest(client, `comment-${action.kind}:${user.id}:${action.id}`, () =>
      mutation.mutateAsync(variables)
    );
  };
  return {
    like: (id: string, isLiked?: boolean) => run({ kind: 'like', id, isLiked }),
    edit: (id: string, content: string) => run({ kind: 'edit', id, content }),
    isPending: (id: string) =>
      pending.some(variables => variables?.id === id && variables.actorId === user?.id),
  };
}
