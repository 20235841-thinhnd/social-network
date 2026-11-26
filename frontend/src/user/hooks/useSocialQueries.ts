import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_CONFIG } from '../constants/config';
import { commentsApi } from '../services/api/comments.api';
import { messagesApi } from '../services/api/messages.api';
import { notificationsApi } from '../services/api/notifications.api';
import { postsApi } from '../services/api/posts.api';
import { usersApi } from '../services/api/users.api';
import { authApi } from '../services/api/auth.api';
import type { UpdateProfileInput, User } from '../types';
import { projectSocialPost, projectSocialUser } from './socialCache';
import { useFollowMutation, useLikeMutation } from './useSocialMutations';
import { reportsApi } from '../services/api/reports.api';
export { useDeleteComment } from './useDeleteComment';

const invalidateSocial = (client: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    client.invalidateQueries({ queryKey: ['feed'] }),
    client.invalidateQueries({ queryKey: ['user-posts'] }),
  ]);

export function useNewsFeed() {
  const client = useQueryClient();
  return useInfiniteQuery({
    queryKey: ['feed'],
    queryFn: async ({ pageParam }) => {
      const page = await postsApi.getNewsFeed(pageParam, API_CONFIG.pageSize);
      return { ...page, data: page.data.map(post => projectSocialPost(client, post)) };
    },
    initialPageParam: 1,
    getNextPageParam: last => (last.meta.hasMore ? last.meta.page + 1 : undefined),
  });
}

export function usePostActions() {
  const client = useQueryClient();
  const refresh = () => invalidateSocial(client);
  return {
    create: useMutation({ mutationFn: postsApi.createPost, onSuccess: refresh }),
    update: useMutation({
      mutationFn: ({ id, content }: { id: string; content: string }) =>
        postsApi.updatePost(id, content),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: postsApi.deletePost, onSuccess: refresh }),
    like: useLikeMutation(),
    comment: useMutation({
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
export function useConnections(id: string, type: 'followers' | 'following') {
  const client = useQueryClient();
  return useQuery({
    queryKey: ['connections', id, type],
    queryFn: async () =>
      (await usersApi.connections(id, type)).map(user => projectSocialUser(client, user)),
    enabled: Boolean(id),
  });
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
  });
export const useUnreadNotificationCount = () =>
  useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.unreadCount,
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
  useQuery({ queryKey: ['conversations'], queryFn: messagesApi.list });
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
    mutationFn: (input: UpdateProfileInput) => usersApi.updateProfile(input),
    onSuccess: updated => {
      client.invalidateQueries({ queryKey: ['user'] });
      onSuccess(updated);
    },
  });
}
