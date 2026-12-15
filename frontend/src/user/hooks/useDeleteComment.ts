import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { commentsApi } from '../services/api/comments.api';
import { removeCommentTree } from '../utils/comments';
import { useAuth } from './useAuth';
import {
  cancelSocialReads,
  captureSocialScope,
  isCurrentSocialScope,
  shareSocialRequest,
  updateCachedPosts,
  type SocialScope,
} from './socialCache';

interface DeleteCommentVariables {
  id: string;
  actorId: string;
  scope: SocialScope;
}

export function useDeleteComment() {
  const client = useQueryClient();
  const { user } = useAuth();
  const pending = useMutationState({
    filters: { mutationKey: ['comments', 'delete'], status: 'pending' },
    select: mutation => mutation.state.variables as DeleteCommentVariables | undefined,
  });
  const mutation = useMutation({
    mutationKey: ['comments', 'delete'],
    retry: false,
    mutationFn: (variables: DeleteCommentVariables): Promise<unknown> => {
      if (!isCurrentSocialScope(client, variables.scope)) {
        return Promise.reject({ status: 409, message: 'Your account changed. Please try again.' });
      }
      return commentsApi.delete(variables.id);
    },
    onSuccess: async (_result, variables) => {
      if (!isCurrentSocialScope(client, variables.scope)) return;
      await cancelSocialReads(client);
      if (!isCurrentSocialScope(client, variables.scope)) return;
      updateCachedPosts(client, post => {
        const removed = removeCommentTree(post.comments, variables.id);
        return removed.removedCount
          ? {
              ...post,
              comments: removed.comments,
              commentsCount: Math.max(0, post.commentsCount - removed.removedCount),
            }
          : post;
      });
    },
  });
  return {
    ...mutation,
    variables: mutation.variables?.id,
    mutateAsync: (id: string): Promise<unknown> => {
      if (!user) return Promise.reject({ status: 401, message: 'Sign in before trying again.' });
      const variables = { id, actorId: user.id, scope: captureSocialScope(client) };
      return shareSocialRequest(client, `delete-comment:${user.id}:${id}`, () =>
        mutation.mutateAsync(variables)
      );
    },
    isDeleting: (id: string) =>
      pending.some(variables => variables?.id === id && variables.actorId === user?.id),
  };
}
