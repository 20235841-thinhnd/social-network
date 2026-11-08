import { API_CONFIG } from "../../constants/config";
import type {
  AdminAlert,
  AdminResourceRecord,
  AdminSettings,
  NotificationListResponse,
  UnreadCountResponse,
} from "../../types";
import { mockApi } from "../mock/mockApi";
import { apiClient } from "./apiClient";
export interface AdminStats {
  users: number;
  posts: number;
  reports: number;
  activeToday: number;
}

export const adminApi = {
  stats: async (): Promise<AdminStats> =>
    API_CONFIG.useMock ? mockApi.adminStats() : (await apiClient.get("/admin/stats")).data,
  resource: async (
    resource: "users" | "posts" | "comments" | "reports",
  ): Promise<AdminResourceRecord[]> =>
    API_CONFIG.useMock
      ? mockApi.getAdminResource(resource)
      : (await apiClient.get(`/admin/${resource}`)).data,
  alerts: async (
    page = 1,
    limit = 7,
  ): Promise<Omit<NotificationListResponse, "data"> & { data: AdminAlert[] }> =>
    API_CONFIG.useMock
      ? mockApi.getAdminAlerts(page, limit)
      : (await apiClient.get("/admin/alerts", { params: { page, limit } })).data,
  alertUnreadCount: async (): Promise<UnreadCountResponse> =>
    API_CONFIG.useMock
      ? mockApi.getAdminAlertUnreadCount()
      : (await apiClient.get("/admin/alerts/unread-count")).data,
  markAlertRead: async (id: string): Promise<AdminAlert> =>
    API_CONFIG.useMock
      ? mockApi.readAdminAlert(id)
      : (await apiClient.patch(`/admin/alerts/${id}/read`)).data,
  markAllAlertsRead: async () =>
    API_CONFIG.useMock
      ? mockApi.readAllAdminAlerts()
      : (await apiClient.patch("/admin/alerts/read-all")).data,
  updateResourceStatus: async (
    resource: "users" | "posts" | "comments" | "reports",
    id: string,
    status: string,
  ): Promise<AdminResourceRecord> =>
    API_CONFIG.useMock
      ? mockApi.updateAdminResourceStatus(resource, id, status)
      : (await apiClient.patch(`/admin/${resource}/${id}`, { status })).data,
  settings: async (): Promise<AdminSettings> =>
    API_CONFIG.useMock ? mockApi.getAdminSettings() : (await apiClient.get("/admin/settings")).data,
  updateSettings: async (input: AdminSettings): Promise<AdminSettings> =>
    API_CONFIG.useMock
      ? mockApi.updateAdminSettings(input)
      : (await apiClient.patch("/admin/settings", input)).data,
};
