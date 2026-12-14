import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { TOKEN_KEY } from '../constants/config';
import { connectionPagesKey } from '../constants/queryKeys';
import type { Comment, Paginated, Post, PostAuthor, User } from '../types';

export interface SocialScope {
  epoch: number;
  token: string | null;
}

export interface LikeFields {
  isLiked: boolean;
  likesCount: number;
}

export interface FollowFields {
  isFollowing: boolean;
  followersCount: number;
}

interface SocialState {
  epoch: number;
  requests: Map<string, Promise<unknown>>;
  likes: Map<string, LikeFields>;
  follows: Map<string, FollowFields>;
  followingCounts: Map<string, number>;
  commentLikes: Map<string, boolean>;
  commentEdits: Map<string, { content: string; editedAt: string }>;
}

const states = new WeakMap<QueryClient, SocialState>();
const prefixes = ['feed', 'user-posts', 'post', 'user', 'users-search', 'connections'] as const;

function stateFor(client: QueryClient): SocialState {
  let state = states.get(client);
  if (!state) {
    state = {
      epoch: 0,
      requests: new Map(),
      likes: new Map(),
      follows: new Map(),
      followingCounts: new Map(),
      commentLikes: new Map(),
      commentEdits: new Map(),
    };
    states.set(client, state);
  }
  return state;
}

// Called at an account boundary so old requests cannot change the next viewer's cache.
export function resetSocialScope(client: QueryClient) {
  const state = stateFor(client);
  state.epoch++;
  state.requests.clear();
  state.likes.clear();
  state.follows.clear();
  state.followingCounts.clear();
  state.commentLikes.clear();
  state.commentEdits.clear();
}

export function captureSocialScope(client: QueryClient): SocialScope {
  return { epoch: stateFor(client).epoch, token: localStorage.getItem(TOKEN_KEY) };
}

export function isCurrentSocialScope(client: QueryClient, scope: SocialScope): boolean {
  return scope.epoch === stateFor(client).epoch && scope.token === localStorage.getItem(TOKEN_KEY);
}

export function assertCurrentSocialScope(client: QueryClient, scope: SocialScope) {
  if (!isCurrentSocialScope(client, scope)) {
    throw { status: 409, message: 'Your account changed. Please try again.' };
  }
}

// Reserve before mutateAsync/onMutate: two mounted copies of one entity share one request.
export function shareSocialRequest<T>(
  client: QueryClient,
  key: string,
  execute: () => Promise<T>
): Promise<T> {
  const requests = stateFor(client).requests;
  const scope = captureSocialScope(client);
  const existing = requests.get(key);
  if (existing) return existing as Promise<T>;
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const shared = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  requests.set(key, shared);
  const release = () => {
    if (requests.get(key) !== shared) return;
    requests.delete(key);
    // Promise completion is after mutation callbacks/status updates, so even
    // simultaneous settlements have exactly one final request to reconcile.
    if (!requests.size && isCurrentSocialScope(client, scope)) {
      void refreshSocialReads(client).catch(() => {
        /* Read queries expose their own errors; a confirmed action stays successful. */
      });
    }
  };
  try {
    void execute().then(
      value => {
        release();
        resolve(value);
      },
      failure => {
        release();
        reject(failure);
      }
    );
  } catch (failure) {
    release();
    reject(failure);
  }
  return shared;
}

export const cancelSocialReads = (client: QueryClient) =>
  Promise.all(prefixes.map(prefix => client.cancelQueries({ queryKey: [prefix] })));

export const refreshSocialReads = (client: QueryClient) =>
  Promise.all(prefixes.map(prefix => client.invalidateQueries({ queryKey: [prefix] })));

export function projectSocialUser<T extends PostAuthor>(client: QueryClient, user: T): T {
  const state = stateFor(client);
  const follow = state.follows.get(user.id);
  const followingCount = state.followingCounts.get(user.id);
  return follow || followingCount !== undefined
    ? { ...user, ...follow, ...(followingCount === undefined ? {} : { followingCount }) }
    : user;
}

function mapComment(comment: Comment, mapUser: (user: PostAuthor) => PostAuthor): Comment {
  return {
    ...comment,
    author: mapUser(comment.author),
    replies: comment.replies.map(reply => mapComment(reply, mapUser)),
  };
}

function mapPostUsers(post: Post, mapUser: (user: PostAuthor) => PostAuthor): Post {
  return {
    ...post,
    author: mapUser(post.author),
    comments: post.comments.map(comment => mapComment(comment, mapUser)),
  };
}

function projectCommentState(client: QueryClient, comment: Comment): Comment {
  const state = stateFor(client);
  const knownLike = state.commentLikes.get(comment.id);
  const knownEdit = state.commentEdits.get(comment.id);
  return {
    ...comment,
    ...(comment.isLiked === undefined && knownLike !== undefined ? { isLiked: knownLike } : {}),
    ...(!comment.editedAt && knownEdit?.content === comment.content
      ? { editedAt: knownEdit.editedAt }
      : {}),
    replies: comment.replies.map(reply => projectCommentState(client, reply)),
  };
}

export function confirmCommentLike(client: QueryClient, id: string, isLiked: boolean) {
  stateFor(client).commentLikes.set(id, isLiked);
}

export function confirmCommentEdit(client: QueryClient, comment: Comment) {
  if (comment.editedAt)
    stateFor(client).commentEdits.set(comment.id, {
      content: comment.content,
      editedAt: comment.editedAt,
    });
}

export function projectSocialPost(client: QueryClient, post: Post): Post {
  const projected = mapPostUsers(post, user => projectSocialUser(client, user));
  return {
    ...projected,
    comments: projected.comments.map(comment => projectCommentState(client, comment)),
    ...stateFor(client).likes.get(post.id),
  };
}

export function syncProfileCache(client: QueryClient, user: User) {
  updateCachedUser(client, user.id, cached => ({ ...cached, ...user }));
  client.setQueryData(['user', user.id], user);
  updateCachedPosts(client, post =>
    mapPostUsers(post, author =>
      author.id === user.id
        ? { ...author, name: user.name, username: user.username, avatar: user.avatar }
        : author
    )
  );
}

export function updateCachedPosts(client: QueryClient, mapPost: (post: Post) => Post) {
  client.setQueriesData<InfiniteData<Paginated<Post>>>({ queryKey: ['feed'] }, data =>
    data
      ? { ...data, pages: data.pages.map(page => ({ ...page, data: page.data.map(mapPost) })) }
      : data
  );
  client.setQueriesData<Post[]>({ queryKey: ['user-posts'] }, data => data?.map(mapPost));
  client.setQueriesData<Post | null>({ queryKey: ['post'] }, post => (post ? mapPost(post) : post));
}

export function removeCachedPost(client: QueryClient, id: string) {
  client.setQueriesData<InfiniteData<Paginated<Post>>>({ queryKey: ['feed'] }, data =>
    data
      ? {
          ...data,
          pages: data.pages.map(page => ({
            ...page,
            data: page.data.filter(post => post.id !== id),
          })),
        }
      : data
  );
  client.setQueriesData<Post[]>({ queryKey: ['user-posts'] }, posts =>
    posts?.filter(post => post.id !== id)
  );
  client.setQueryData<Post | null>(['post', id], null);
}

export function updateCachedUser(client: QueryClient, id: string, update: (user: User) => User) {
  const mapUser = (user: User) => (user.id === id ? update(user) : user);
  client.setQueriesData<User>({ queryKey: ['user'] }, user => (user ? mapUser(user) : user));
  client.setQueriesData<User[]>({ queryKey: ['users-search'] }, users => users?.map(mapUser));
  client.setQueriesData<InfiniteData<Paginated<User>>>(
    { queryKey: ['connections'], predicate: query => query.queryKey[3] === 'pages' },
    data =>
      data
        ? {
            ...data,
            pages: data.pages.map(page => ({ ...page, data: page.data.map(mapUser) })),
          }
        : data
  );
  updateCachedPosts(client, post =>
    mapPostUsers(post, user => (isFullUser(user) ? mapUser(user) : user))
  );
}

export function findCachedPost(client: QueryClient, id: string): Post | undefined {
  const detail = client.getQueryData<Post | null>(['post', id]);
  if (detail) return detail;
  for (const [, data] of client.getQueriesData<InfiniteData<Paginated<Post>>>({
    queryKey: ['feed'],
  })) {
    const post = data?.pages.flatMap(page => page.data).find(item => item.id === id);
    if (post) return post;
  }
  for (const [, posts] of client.getQueriesData<Post[]>({ queryKey: ['user-posts'] })) {
    const post = posts?.find(item => item.id === id);
    if (post) return post;
  }
}

export function findCachedUser(client: QueryClient, id: string): User | undefined {
  for (const [, user] of client.getQueriesData<User>({ queryKey: ['user'] })) {
    if (user?.id === id) return user;
  }
  for (const [, users] of client.getQueriesData<User[]>({ queryKey: ['users-search'] })) {
    const user = users?.find(item => item.id === id);
    if (user) return user;
  }
  for (const [, data] of client.getQueriesData<InfiniteData<Paginated<User>>>({
    queryKey: ['connections'],
    predicate: query => query.queryKey[3] === 'pages',
  })) {
    const user = data?.pages.flatMap(page => page.data).find(item => item.id === id);
    if (user) return user;
  }
  for (const [, data] of client.getQueriesData<InfiniteData<Paginated<Post>>>({
    queryKey: ['feed'],
  })) {
    const user = data?.pages
      .flatMap(page => page.data)
      .map(post => findPostUser(post, id))
      .find(Boolean);
    if (user) return user;
  }
  for (const [, posts] of client.getQueriesData<Post[]>({ queryKey: ['user-posts'] })) {
    const user = posts?.map(post => findPostUser(post, id)).find(Boolean);
    if (user) return user;
  }
}

function isFullUser(author: PostAuthor): author is User {
  return 'email' in author && 'followersCount' in author && 'followingCount' in author;
}

function findPostUser(post: Post, id: string): User | undefined {
  if (post.author.id === id && isFullUser(post.author)) return post.author;
  const findCommentUser = (comment: Comment): User | undefined =>
    comment.author.id === id && isFullUser(comment.author)
      ? comment.author
      : comment.replies.map(findCommentUser).find(Boolean);
  return post.comments.map(findCommentUser).find(Boolean);
}

export function setLikeFields(client: QueryClient, id: string, fields: LikeFields) {
  updateCachedPosts(client, post => (post.id === id ? { ...post, ...fields } : post));
}

export function startLike(client: QueryClient, id: string, fields: LikeFields) {
  stateFor(client).likes.set(id, fields);
  setLikeFields(client, id, fields);
}

export function finishLike(client: QueryClient, id: string, fields?: LikeFields) {
  stateFor(client).likes.delete(id);
  if (fields) setLikeFields(client, id, fields);
}

export function startFollow(
  client: QueryClient,
  actor: User,
  id: string,
  fields: FollowFields,
  delta: number
) {
  const state = stateFor(client);
  state.follows.set(id, fields);
  const count =
    state.followingCounts.get(actor.id) ??
    findCachedUser(client, actor.id)?.followingCount ??
    actor.followingCount;
  const nextCount = Math.max(0, count + delta);
  state.followingCounts.set(actor.id, nextCount);
  // Keep the actor's latest count even when their profile has never been opened.
  const cachedActor = findCachedUser(client, actor.id) ?? actor;
  client.setQueryData<User>(['user', actor.id], current =>
    projectSocialUser(client, current ?? cachedActor)
  );
  updateCachedUser(client, id, user => ({ ...user, ...fields }));
  updateCachedUser(client, actor.id, user => projectSocialUser(client, user));
  return nextCount - count;
}

export function finishFollow(
  client: QueryClient,
  actorId: string,
  id: string,
  fields?: FollowFields,
  rollbackDelta = 0
) {
  const state = stateFor(client);
  state.follows.delete(id);
  if (rollbackDelta) {
    const count = Math.max(0, (state.followingCounts.get(actorId) ?? 0) - rollbackDelta);
    state.followingCounts.set(actorId, count);
    updateCachedUser(client, actorId, user => ({ ...user, followingCount: count }));
  }
  if (fields) updateCachedUser(client, id, user => ({ ...user, ...fields }));
}

export function clearFollowingOverlayIfIdle(client: QueryClient) {
  const state = stateFor(client);
  if (!state.follows.size) state.followingCounts.clear();
}

// Membership changes only after confirmation, so an unfollow failure keeps its row/error visible.
export function reconcileConnectionLists(
  client: QueryClient,
  actor: User,
  target: User,
  followed: boolean,
  previouslyFollowed?: boolean
) {
  const delta =
    previouslyFollowed === undefined ? 0 : Number(followed) - Number(previouslyFollowed);
  const updateList = (owner: string, type: 'followers' | 'following', person: User) => {
    client.setQueryData<InfiniteData<Paginated<User>>>(connectionPagesKey(owner, type), data => {
      if (!data) return data;
      return {
        ...data,
        pages: data.pages.map(page => ({
          ...page,
          data: followed ? page.data : page.data.filter(user => user.id !== person.id),
          meta: { ...page.meta, total: Math.max(0, page.meta.total + delta) },
        })),
      };
    });
  };
  // New follows are positioned by the server on the final refetch, never inserted
  // into an arbitrary partial page. Pagination stays blocked while writes settle.
  updateList(actor.id, 'following', target);
  updateList(target.id, 'followers', { ...actor, isFollowing: false });
}
