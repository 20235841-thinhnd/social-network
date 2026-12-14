import {
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { API_CONFIG } from '../constants/config';
import { connectionPagesKey } from '../constants/queryKeys';
import { commentsApi } from '../services/api/comments.api';
import { friendsApi } from '../services/api/friends.api';
import { messagesApi } from '../services/api/messages.api';
import { notificationsApi } from '../services/api/notifications.api';
import { postsApi } from '../services/api/posts.api';
import { asApiError } from '../services/api/apiClient';
import { usersApi } from '../services/api/users.api';
import { authApi } from '../services/api/auth.api';
import type { Paginated, Post, PostPrivacy, UpdateProfileInput, User } from '../types';
import { assertPageProgress, nextPageParam } from '../utils/pagination';
import {
  projectSocialPost,
  projectSocialUser,
  captureSocialScope,
  isCurrentSocialScope,
  refreshSocialReads,
  syncProfileCache,
  removeCachedPost,
  updateCachedPosts,
} from './socialCache';
import { useFollowMutation, useLikeMutation } from './useSocialMutations';
import { reportsApi } from '../services/api/reports.api';
export { useDeleteComment } from './useDeleteComment';

const invalidateSocial = (client: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    client.invalidateQueries({ queryKey: ['feed'] }),
    client.invalidateQueries({ queryKey: ['user-posts'] }),
    client.invalidateQueries({ queryKey: ['post'] }),
  ]);

export function useNewsFeed() {
  const client = useQueryClient();
  // Shared social requests reconcile together, including a like overlapping a follow.
  const pendingSocialWrites = useIsMutating({ mutationKey: ['social'] });
  const pendingPostWrites = useIsMutating({ mutationKey: ['post-write'] });
  const query = useInfiniteQuery({
    queryKey: ['feed'],
    queryFn: async ({ pageParam }) => {
      const page = await postsApi.getNewsFeed(pageParam, API_CONFIG.pageSize);
      assertPageProgress(page, client.getQueryData<InfiniteData<Paginated<Post>>>(['feed'])?.pages);
      return { ...page, data: page.data.map(post => projectSocialPost(client, post)) };
    },
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
  return { ...query, isPaginationBlocked: pendingSocialWrites > 0 || pendingPostWrites > 0 };
}

export function usePostActions() {
  const client = useQueryClient();
  const begin = () => captureSocialScope(client);
  const refresh = (_result: unknown, _input: unknown, scope: ReturnType<typeof begin>) =>
    isCurrentSocialScope(client, scope) ? invalidateSocial(client) : undefined;
  return {
    create: useMutation({
      mutationKey: ['post-write', 'create'],
      onMutate: begin,
      mutationFn: postsApi.createPost,
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationKey: ['post-write', 'update'],
      onMutate: begin,
      mutationFn: ({
        id,
        content,
        privacy,
      }: {
        id: string;
        content: string;
        privacy?: PostPrivacy;
      }) => postsApi.updatePost(id, content, privacy),
      onSuccess: (updated, _input, scope) => {
        if (!isCurrentSocialScope(client, scope)) return;
        updateCachedPosts(client, post =>
          post.id === updated.id ? projectSocialPost(client, updated) : post
        );
        return invalidateSocial(client);
      },
    }),
    remove: useMutation({
      mutationKey: ['post-write', 'delete'],
      onMutate: begin,
      mutationFn: postsApi.deletePost,
      onSuccess: (_result, id, scope) => {
        if (!isCurrentSocialScope(client, scope)) return;
        removeCachedPost(client, id);
        return invalidateSocial(client);
      },
    }),
    like: useLikeMutation(),
    comment: useMutation({
      onMutate: begin,
      mutationFn: ({
        postId,
        content,
        parentId,
      }: {
        postId: string;
        content: string;
        parentId?: string;
      }) => commentsApi.create(postId, content, parentId),
      onSuccess: refresh,
    }),
  };
}

export function usePost(id: string) {
  const client = useQueryClient();
  return useQuery<Post | null>({
    queryKey: ['post', id],
    queryFn: async ({ signal }) => projectSocialPost(client, await postsApi.getPost(id, signal)),
    enabled: Boolean(id),
    retry: (attempt, error) =>
      attempt < 1 && ![400, 401, 403, 404].includes(asApiError(error).status),
  });
}

export function useUser(id: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ['user', id],
    queryFn: async () => projectSocialUser(client, await usersApi.getUser(id)),
    enabled: Boolean(id),
  });
}
export function useUserPosts(id: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ['user-posts', id],
    queryFn: async () =>
      (await postsApi.getUserPosts(id)).map(post => projectSocialPost(client, post)),
    enabled: Boolean(id),
  });
}
export function useConnections(
  id: string,
  type: 'followers' | 'following',
  options: { enabled?: boolean } = {}
) {
  const client = useQueryClient();
  const queryKey = connectionPagesKey(id, type);
  const pendingSocialWrites = useIsMutating({ mutationKey: ['social'] });
  const query = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam }) => {
      const page = await usersApi.connections(id, type, pageParam, API_CONFIG.connectionsPageSize);
      assertPageProgress(page, client.getQueryData<InfiniteData<Paginated<User>>>(queryKey)?.pages);
      return { ...page, data: page.data.map(user => projectSocialUser(client, user)) };
    },
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: Boolean(id) && options.enabled !== false,
  });
  return { ...query, isPaginationBlocked: pendingSocialWrites > 0 };
}
export function useSearchUsers(query: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ['users-search', query],
    queryFn: async () =>
      (await usersApi.search(query)).map(user => projectSocialUser(client, user)),
    enabled: query.trim().length > 0,
  });
}
export function useFollow() {
  return useFollowMutation();
}
export const useNotifications = (limit = 20, page = 1) =>
  useQuery({
    queryKey: ['notifications', page, limit],
    queryFn: () => notificationsApi.list(page, limit),
    refetchInterval: 5000,
  });
export const useUnreadNotificationCount = () =>
  useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 5000,
  });
export function useNotificationActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ['notifications'] });
  return {
    read: useMutation({ mutationFn: notificationsApi.markRead, onSuccess: refresh }),
    readAll: useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: refresh }),
  };
}
export const useConversations = () =>
  useQuery({
    queryKey: ['conversations'],
    queryFn: messagesApi.list,
    refetchInterval: 4000,
  });
export function useStartConversation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (recipientId: string) => messagesApi.start(recipientId),
    onSuccess: () => client.invalidateQueries({ queryKey: ['conversations'] }),
  });
}
export function useMarkConversationRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (conversationId: string) => messagesApi.markRead(conversationId),
    onMutate: async (conversationId: string) => {
      client.setQueryData<Array<{ id: string; unreadCount: number }>>(
        ['conversations'],
        current =>
          current?.map(item =>
            item.id === conversationId ? { ...item, unreadCount: 0 } : item
          )
      );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['conversations'] }),
  });
}
export const useFriends = () => useQuery({ queryKey: ['friends'], queryFn: friendsApi.list });
export const useFriendRequests = () =>
  useQuery({ queryKey: ['friend-requests'], queryFn: friendsApi.requests });
export function useFriendActions() {
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['friends'] });
    void client.invalidateQueries({ queryKey: ['friend-requests'] });
    void client.invalidateQueries({ queryKey: ['user'] });
    void client.invalidateQueries({ queryKey: ['users-search'] });
    void client.invalidateQueries({ queryKey: ['feed'] });
  };
  return {
    sendRequest: useMutation({
      mutationFn: (recipientId: string) => friendsApi.sendRequest(recipientId),
      onSuccess: refresh,
    }),
    respond: useMutation({
      mutationFn: ({ requesterId, action }: { requesterId: string; action: 'ACCEPT' | 'REJECT' }) =>
        friendsApi.respond(requesterId, action),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (userId: string) => friendsApi.remove(userId),
      onSuccess: refresh,
    }),
  };
}
export function useSendMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, content }: { conversationId: string; content: string }) =>
      messagesApi.send(conversationId, content),
    onSuccess: () => client.invalidateQueries({ queryKey: ['conversations'] }),
  });
}
export const useForgotPassword = () => useMutation({ mutationFn: authApi.forgotPassword });
export const useReportPost = () => useMutation({ mutationFn: reportsApi.create, retry: false });
export function useUpdateProfile(onSuccess: (user: User) => void) {
  const client = useQueryClient();
  return useMutation({
    onMutate: () => captureSocialScope(client),
    mutationFn: (input: UpdateProfileInput) => usersApi.updateProfile(input),
    onSuccess: (updated, _input, scope) => {
      if (!scope || !isCurrentSocialScope(client, scope)) return;
      syncProfileCache(client, updated);
      onSuccess(updated);
      return refreshSocialReads(client);
    },
  });
}
