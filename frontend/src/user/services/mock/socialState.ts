import type { Post, User } from '../../types';

const SOCIAL_KEY = 'circlo_mock_social_v1';
const VERSION = 1;

type IdSets = Map<string, Set<string>>;
interface SocialState {
  follows: IdSets;
  followRequests: IdSets;
  likes: IdSets;
}
interface PersistedSocialState {
  version: typeof VERSION;
  follows: [string, string][];
  followRequests?: [string, string][];
  likes: [string, string[]][];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isFollow = (value: unknown): value is [string, string] =>
  Array.isArray(value) &&
  value.length === 2 &&
  typeof value[0] === 'string' &&
  typeof value[1] === 'string';
const isLike = (value: unknown): value is [string, string[]] =>
  Array.isArray(value) &&
  value.length === 2 &&
  typeof value[0] === 'string' &&
  Array.isArray(value[1]) &&
  value[1].every(id => typeof id === 'string');

export function createSocialState({
  getUserIds,
  getPosts,
}: {
  getUserIds: () => string[];
  getPosts: () => Pick<Post, 'id' | 'likesCount' | 'isLiked'>[];
}) {
  const seededPosts = getPosts();
  // Existing design totals include people outside the small demo account list.
  // The seed's isLiked flag represents u1, and is counted exactly once below.
  const likeBaselines = new Map(
    seededPosts.map(post => [post.id, Math.max(0, post.likesCount - (post.isLiked ? 1 : 0))])
  );
  const follows: IdSets = new Map();
  const knownUsers = new Set(getUserIds());
  for (const [actor, target] of [
    ['u1', 'u2'],
    ['u1', 'u3'],
    ['u2', 'u3'],
    ['u3', 'u1'],
    ['u4', 'u1'],
  ]) {
    if (!knownUsers.has(actor) || !knownUsers.has(target)) continue;
    if (!follows.has(actor)) follows.set(actor, new Set());
    follows.get(actor)!.add(target);
  }
  let state: SocialState = {
    follows,
    followRequests: new Map(),
    likes: new Map(
      seededPosts.map(post => [
        post.id,
        new Set(post.isLiked && knownUsers.has('u1') ? ['u1'] : []),
      ])
    ),
  };

  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SOCIAL_KEY) ?? 'null');
    if (
      isRecord(saved) &&
      saved.version === VERSION &&
      Array.isArray(saved.follows) &&
      saved.follows.every(isFollow) &&
      Array.isArray(saved.likes) &&
      saved.likes.every(isLike)
    ) {
      const restored: SocialState = { follows: new Map(), followRequests: new Map(), likes: new Map() };
      for (const [actor, target] of saved.follows) {
        if (actor === target || !knownUsers.has(actor) || !knownUsers.has(target)) continue;
        if (!restored.follows.has(actor)) restored.follows.set(actor, new Set());
        restored.follows.get(actor)!.add(target);
      }
      if (Array.isArray(saved.followRequests)) {
        for (const entry of saved.followRequests) {
          if (!isFollow(entry)) continue;
          const [actor, target] = entry;
          if (actor === target || !knownUsers.has(actor) || !knownUsers.has(target)) continue;
          if (!restored.followRequests.has(actor)) restored.followRequests.set(actor, new Set());
          restored.followRequests.get(actor)!.add(target);
        }
      }
      const knownPosts = new Set(seededPosts.map(post => post.id));
      for (const [postId, likerIds] of saved.likes) {
        // Created posts are intentionally ephemeral, so stale IDs are discarded on reload.
        if (!knownPosts.has(postId)) continue;
        if (!restored.likes.has(postId)) restored.likes.set(postId, new Set());
        for (const id of likerIds) {
          if (knownUsers.has(id)) restored.likes.get(postId)!.add(id);
        }
      }
      state = restored;
    }
  } catch {
    /* Use the seeded graph if the stored snapshot is malformed or unavailable. */
  }

  const commit = (next: SocialState) => {
    const userIds = new Set(getUserIds());
    const postIds = new Set(getPosts().map(post => post.id));
    const snapshot: PersistedSocialState = {
      version: VERSION,
      follows: [...next.follows].flatMap(([actor, targets]) =>
        [...targets]
          .filter(target => actor !== target && userIds.has(actor) && userIds.has(target))
          .map(target => [actor, target] as [string, string])
      ),
      followRequests: [...next.followRequests].flatMap(([actor, targets]) =>
        [...targets]
          .filter(target => actor !== target && userIds.has(actor) && userIds.has(target))
          .map(target => [actor, target] as [string, string])
      ),
      likes: [...next.likes]
        .filter(([postId]) => postIds.has(postId))
        .map(([postId, likers]) => [postId, [...likers].filter(id => userIds.has(id))]),
    };
    try {
      localStorage.setItem(SOCIAL_KEY, JSON.stringify(snapshot));
    } catch (error) {
      const quotaExceeded =
        isRecord(error) &&
        (error.name === 'QuotaExceededError' ||
          error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          error.code === 22 ||
          error.code === 1014);
      throw {
        status: quotaExceeded ? 413 : 400,
        message: quotaExceeded
          ? 'Your browser storage is full. Free some browser storage or use smaller profile images, then try again.'
          : 'Could not save this demo action. Allow browser storage and try again.',
      };
    }
    state = next;
  };

  return {
    userState(
      id: string,
      viewerId: string
    ): Pick<User, 'followersCount' | 'followingCount' | 'isFollowing' | 'followRequestPending'> {
      // Counts and connection lists represent exactly the same directed demo graph.
      return {
        followersCount: [...state.follows.values()].filter(targets => targets.has(id)).length,
        followingCount: state.follows.get(id)?.size ?? 0,
        isFollowing: id !== viewerId && Boolean(state.follows.get(viewerId)?.has(id)),
        followRequestPending:
          id !== viewerId &&
          !state.follows.get(viewerId)?.has(id) &&
          Boolean(state.followRequests.get(viewerId)?.has(id)),
      };
    },
    postState(id: string, viewerId: string): Pick<Post, 'likesCount' | 'isLiked'> {
      const likers = state.likes.get(id);
      return {
        likesCount: (likeBaselines.get(id) ?? 0) + (likers?.size ?? 0),
        isLiked: Boolean(likers?.has(viewerId)),
      };
    },
    connectionIds(id: string, type: 'followers' | 'following'): string[] {
      return type === 'following'
        ? [...(state.follows.get(id) ?? [])]
        : [...state.follows].filter(([, targets]) => targets.has(id)).map(([actor]) => actor);
    },
    toggleFollow(actor: string, target: string, isTargetPrivate = false) {
      const knownIds = new Set(getUserIds());
      if (!knownIds.has(actor)) throw { message: 'Your session has expired.', status: 401 };
      if (!knownIds.has(target)) throw { message: 'User not found.', status: 404 };
      if (actor === target) throw { message: 'You cannot follow yourself.', status: 400 };
      const targets = new Set(state.follows.get(actor));
      const requests = new Set(state.followRequests.get(actor));
      const next = {
        ...state,
        follows: new Map(state.follows),
        followRequests: new Map(state.followRequests),
      };
      if (targets.has(target)) {
        targets.delete(target);
        next.follows.set(actor, targets);
      } else if (requests.has(target)) {
        requests.delete(target);
        next.followRequests.set(actor, requests);
      } else if (isTargetPrivate) {
        requests.add(target);
        next.followRequests.set(actor, requests);
      } else {
        targets.add(target);
        next.follows.set(actor, targets);
      }
      commit(next);
    },
    incomingRequestIds(recipientId: string): string[] {
      return [...state.followRequests]
        .filter(([, targets]) => targets.has(recipientId))
        .map(([actor]) => actor);
    },
    acceptFollowRequest(requesterId: string, recipientId: string) {
      const requests = new Set(state.followRequests.get(requesterId));
      requests.delete(recipientId);
      const targets = new Set(state.follows.get(requesterId));
      targets.add(recipientId);
      const next = {
        ...state,
        follows: new Map(state.follows),
        followRequests: new Map(state.followRequests),
      };
      next.followRequests.set(requesterId, requests);
      next.follows.set(requesterId, targets);
      commit(next);
    },
    rejectFollowRequest(requesterId: string, recipientId: string) {
      const requests = new Set(state.followRequests.get(requesterId));
      requests.delete(recipientId);
      const next = {
        ...state,
        followRequests: new Map(state.followRequests),
      };
      next.followRequests.set(requesterId, requests);
      commit(next);
    },
    acceptAllFollowRequests(recipientId: string) {
      const next = {
        ...state,
        follows: new Map(state.follows),
        followRequests: new Map(state.followRequests),
      };
      for (const [actor, reqTargets] of state.followRequests) {
        if (!reqTargets.has(recipientId)) continue;
        const updatedReq = new Set(reqTargets);
        updatedReq.delete(recipientId);
        next.followRequests.set(actor, updatedReq);
        const updatedFollows = new Set(next.follows.get(actor));
        updatedFollows.add(recipientId);
        next.follows.set(actor, updatedFollows);
      }
      commit(next);
    },
    toggleLike(postId: string, viewerId: string) {
      if (!getUserIds().includes(viewerId)) {
        throw { message: 'Your session has expired.', status: 401 };
      }
      if (!getPosts().some(post => post.id === postId)) {
        throw { message: 'Post not found.', status: 404 };
      }
      const likers = new Set(state.likes.get(postId));
      if (likers.has(viewerId)) likers.delete(viewerId);
      else likers.add(viewerId);
      const next = { ...state, likes: new Map(state.likes) };
      next.likes.set(postId, likers);
      commit(next);
    },
  };
}
