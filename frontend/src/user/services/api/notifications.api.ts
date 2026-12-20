import { API_CONFIG } from '../../constants/config';
import type { Notification, NotificationListResponse, UnreadCountResponse } from '../../types';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
export const notificationsApi = {
  list: async (page = 1, limit = 20): Promise<NotificationListResponse> =>
    API_CONFIG.useMock
      ? mockApi.getNotifications(page, limit)
      : (await apiClient.get('/notifications', { params: { page, limit } })).data,
  unreadCount: async (): Promise<UnreadCountResponse> =>
    API_CONFIG.useMock
      ? mockApi.getNotificationUnreadCount()
      : (await apiClient.get('/notifications/unread-count')).data,
  markRead: async (id: string) =>
    API_CONFIG.useMock
      ? mockApi.readNotification(id)
      : (await apiClient.patch(`/notifications/${id}/read`)).data,
  markAllRead: async () =>
    API_CONFIG.useMock
      ? mockApi.readAllNotifications()
      : (await apiClient.patch('/notifications/read-all')).data,
};
