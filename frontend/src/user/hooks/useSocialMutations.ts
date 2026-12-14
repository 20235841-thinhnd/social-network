import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { followsApi } from '../services/api/follows.api';
import { likesApi } from '../services/api/likes.api';
import type { User } from '../types';
import { useAuth } from './useAuth';
import {
  cancelSocialReads,
  captureSocialScope,
  clearFollowingOverlayIfIdle,
  findCachedPost,
  findCachedUser,
  finishFollow,
  finishLike,
  isCurrentSocialScope,
  reconcileConnectionLists,
  shareSocialRequest,
  startFollow,
  startLike,
  type FollowFields,
  type LikeFields,
  type SocialScope,
} from './socialCache';

interface Variables {
  id: string;
  actor: User;
  scope: SocialScope;
  desiredLike?: boolean;
}

const validCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function recordFor(value: unknown, id: string): Record<string, unknown> {
  if (!value || typeof value !== 'object') return {};
  const record = value as Record<string, unknown>;
  return record.id !== undefined && record.id !== id ? {} : record;
}

function useSocialMutation(kind: 'like' | 'follow') {
  const client = useQueryClient();
  const { user: actor } = useAuth();
  const pending = useMutationState({
    filters: { mutationKey: ['social', kind], status: 'pending' },
    select: mutation => mutation.state.variables as Variables | undefined,
  });
  const mutation = useMutation({
    mutationKey: ['social', kind],
    retry: false,
    mutationFn: (variables: Variables): Promise<unknown> => {
      if (!isCurrentSocialScope(client, variables.scope)) {
        return Promise.reject({ message: 'Your account changed. Please try again.', status: 409 });
      }
      return kind === 'like' ? likesApi.toggle(variables.id, variables.desiredLike) : followsApi.toggle(variables.id);
    },
    onMutate: async (variables: Variables) => {
      await cancelSocialReads(client);
      if (!isCurrentSocialScope(client, variables.scope)) return undefined;
      if (kind === 'like') {
        const post = findCachedPost(client, variables.id);
        if (!post) return undefined;
        const before: LikeFields = { isLiked: post.isLiked, likesCount: post.likesCount };
        const after: LikeFields = {
          isLiked: !post.isLiked,
          likesCount: Math.max(0, post.likesCount + (post.isLiked ? -1 : 1)),
        };
        startLike(client, variables.id, after);
        return { kind: 'like' as const, before, after };
      }
      const target = findCachedUser(client, variables.id);
      if (!target) return undefined;
      const before: FollowFields = {
        isFollowing: target.isFollowing,
        followersCount: target.followersCount,
        followRequestPending: Boolean(target.followRequestPending),
      };
      let after: FollowFields;
      let delta = 0;
      if (target.isFollowing) {
        delta = -1;
        after = {
          isFollowing: false,
          followersCount: Math.max(0, target.followersCount - 1),
          followRequestPending: false,
        };
      } else if (target.followRequestPending) {
        after = {
          isFollowing: false,
          followersCount: target.followersCount,
          followRequestPending: false,
        };
      } else if (target.isPrivate) {
        after = {
          isFollowing: false,
          followersCount: target.followersCount,
          followRequestPending: true,
        };
      } else {
        delta = 1;
        after = {
          isFollowing: true,
          followersCount: target.followersCount + 1,
          followRequestPending: false,
        };
      }
      const actorDelta = startFollow(client, variables.actor, variables.id, after, delta);
      return { kind: 'follow' as const, before, after, actorDelta };
    },
    onSuccess: async (result, variables, context) => {
      if (!isCurrentSocialScope(client, variables.scope)) return;
      await cancelSocialReads(client);
      if (!isCurrentSocialScope(client, variables.scope)) return;
      const record = recordFor(result, variables.id);
      if (kind === 'like') {
        const previous =
          context?.kind === 'like' ? context.after : findCachedPost(client, variables.id);
        if (!previous) return;
        finishLike(client, variables.id, {
          isLiked: typeof record.isLiked === 'boolean' ? record.isLiked : previous.isLiked,
          likesCount: validCount(record.likesCount) ? record.likesCount : previous.likesCount,
        });
      } else {
        const previous =
          context?.kind === 'follow' ? context.after : findCachedUser(client, variables.id);
        if (!previous) return;
        const fields: FollowFields = {
          isFollowing:
            typeof record.isFollowing === 'boolean' ? record.isFollowing : previous.isFollowing,
          followersCount: validCount(record.followersCount)
            ? record.followersCount
            : previous.followersCount,
          followRequestPending:
            typeof record.followRequestPending === 'boolean'
              ? record.followRequestPending
              : previous.followRequestPending,
        };
        // A canonical no-op response must also undo the actor's optimistic count change.
        const reverse =
          context?.kind === 'follow' && fields.isFollowing !== context.after.isFollowing
            ? context.actorDelta
            : 0;
        finishFollow(client, variables.actor.id, variables.id, fields, reverse);
        const target = findCachedUser(client, variables.id);
        if (target)
          reconcileConnectionLists(
            client,
            findCachedUser(client, variables.actor.id) ?? variables.actor,
            target,
            fields.isFollowing,
            context?.kind === 'follow' ? context.before.isFollowing : undefined
          );
      }
    },
    onError: async (_failure, variables, context) => {
      if (!isCurrentSocialScope(client, variables.scope) || !context) return;
      await cancelSocialReads(client);
      if (!isCurrentSocialScope(client, variables.scope) || !context) return;
      if (context.kind === 'like') finishLike(client, variables.id, context.before);
      else
        finishFollow(client, variables.actor.id, variables.id, context.before, context.actorDelta);
    },
    onSettled: (_result, _failure, variables) => {
      if (!isCurrentSocialScope(client, variables.scope)) return;
      clearFollowingOverlayIfIdle(client);
    },
  });

  const mutateAsync = (id: string): Promise<unknown> => {
    if (!actor) return Promise.reject({ message: 'Sign in before trying again.', status: 401 });
    if (kind === 'follow' && actor.id === id)
      return Promise.reject({ message: 'You cannot follow yourself.', status: 400 });
    const cachedPost = kind === 'like' ? findCachedPost(client, id) : undefined;
    return shareSocialRequest(client, `${kind}:${actor.id}:${id}`, () =>
      mutation.mutateAsync({
        id, actor, scope: captureSocialScope(client),
        desiredLike: cachedPost ? !cachedPost.isLiked : undefined,
      })
    );
  };
  const isPendingFor = (id: string) =>
    pending.some(variables => variables?.id === id && variables.actor.id === actor?.id);
  return {
    ...mutation,
    variables: mutation.variables?.id,
    mutateAsync,
    mutate: (id: string) => {
      void mutateAsync(id).catch(() => {});
    },
    isPendingFor,
  };
}

export function useLikeMutation() {
  const mutation = useSocialMutation('like');
  return { ...mutation, isLikePending: mutation.isPendingFor };
}

export function useFollowMutation() {
  const mutation = useSocialMutation('follow');
  return { ...mutation, isFollowingPending: mutation.isPendingFor };
}
