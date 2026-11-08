import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_CONFIG } from "../constants/config";
import { commentsApi } from "../services/api/comments.api";
import { followsApi } from "../services/api/follows.api";
import { likesApi } from "../services/api/likes.api";
import { messagesApi } from "../services/api/messages.api";
import { notificationsApi } from "../services/api/notifications.api";
import { postsApi } from "../services/api/posts.api";
import { usersApi } from "../services/api/users.api";
import { adminApi } from "../services/api/admin.api";
import { authApi } from "../services/api/auth.api";
import type { UpdateProfileInput, User } from "../types";
import type { AdminSettings } from "../types";

const invalidateSocial = (client: ReturnType<typeof useQueryClient>) => {
  client.invalidateQueries({ queryKey: ["feed"] });
  client.invalidateQueries({ queryKey: ["user-posts"] });
};

export function useNewsFeed() {
  return useInfiniteQuery({
    queryKey: ["feed"],
    queryFn: ({ pageParam }) => postsApi.getNewsFeed(pageParam, API_CONFIG.pageSize),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.page + 1 : undefined),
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
    like: useMutation({ mutationFn: likesApi.toggle, onSuccess: refresh }),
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

export const useUser = (id: string) =>
  useQuery({ queryKey: ["user", id], queryFn: () => usersApi.getUser(id), enabled: Boolean(id) });
export const useUserPosts = (id: string) =>
  useQuery({
    queryKey: ["user-posts", id],
    queryFn: () => postsApi.getUserPosts(id),
    enabled: Boolean(id),
  });
export const useConnections = (id: string, type: "followers" | "following") =>
  useQuery({
    queryKey: ["connections", id, type],
    queryFn: () => usersApi.connections(id, type),
    enabled: Boolean(id),
  });
export const useSearchUsers = (query: string) =>
  useQuery({
    queryKey: ["users-search", query],
    queryFn: () => usersApi.search(query),
    enabled: query.trim().length > 0,
  });
export function useFollow() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: followsApi.toggle,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["user"] });
      client.invalidateQueries({ queryKey: ["users-search"] });
    },
  });
}
export const useNotifications = (limit = 20, page = 1) =>
  useQuery({
    queryKey: ["notifications", page, limit],
    queryFn: () => notificationsApi.list(page, limit),
  });
export const useUnreadNotificationCount = () =>
  useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: notificationsApi.unreadCount,
  });
export function useNotificationActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ["notifications"] });
  return {
    read: useMutation({ mutationFn: notificationsApi.markRead, onSuccess: refresh }),
    readAll: useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: refresh }),
  };
}
export const useConversations = () =>
  useQuery({ queryKey: ["conversations"], queryFn: messagesApi.list });
export function useSendMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, content }: { conversationId: string; content: string }) =>
      messagesApi.send(conversationId, content),
    onSuccess: () => client.invalidateQueries({ queryKey: ["conversations"] }),
  });
}
export const useAdminStats = () => useQuery({ queryKey: ["admin-stats"], queryFn: adminApi.stats });
export const useAdminResource = (resource: "users" | "posts" | "comments" | "reports") =>
  useQuery({
    queryKey: ["admin", resource],
    queryFn: () => adminApi.resource(resource),
  });
export const useAdminAlerts = (limit = 7, page = 1) =>
  useQuery({
    queryKey: ["admin-alerts", page, limit],
    queryFn: () => adminApi.alerts(page, limit),
  });
export const useAdminAlertUnreadCount = () =>
  useQuery({
    queryKey: ["admin-alerts", "unread-count"],
    queryFn: adminApi.alertUnreadCount,
  });
export function useAdminAlertActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-alerts"] });
  return {
    read: useMutation({ mutationFn: adminApi.markAlertRead, onSuccess: refresh }),
    readAll: useMutation({ mutationFn: adminApi.markAllAlertsRead, onSuccess: refresh }),
  };
}
export function useAdminResourceAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      resource,
      id,
      status,
    }: {
      resource: "users" | "posts" | "comments" | "reports";
      id: string;
      status: string;
    }) => adminApi.updateResourceStatus(resource, id, status),
    onSuccess: (_, variables) =>
      client.invalidateQueries({ queryKey: ["admin", variables.resource] }),
  });
}
export const useAdminSettings = () =>
  useQuery({ queryKey: ["admin", "settings"], queryFn: adminApi.settings });
export function useUpdateAdminSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: AdminSettings) => adminApi.updateSettings(input),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "settings"] }),
  });
}
export const useForgotPassword = () => useMutation({ mutationFn: authApi.forgotPassword });
export function useUpdateProfile(onSuccess: (user: User) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => usersApi.updateProfile(input),
    onSuccess: (updated) => {
      client.invalidateQueries({ queryKey: ["user"] });
      onSuccess(updated);
    },
  });
}
