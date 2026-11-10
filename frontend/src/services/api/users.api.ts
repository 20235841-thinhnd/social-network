import { API_CONFIG } from "../../constants/config";
import type { UpdateProfileInput, User } from "../../types";
import { mockApi } from "../mock/mockApi";
import { apiClient } from "./apiClient";

export const usersApi = {
  getUser: async (id: string): Promise<User> =>
    API_CONFIG.useMock ? mockApi.getUser(id) : (await apiClient.get(`/users/${id}`)).data,
  updateProfile: async (input: UpdateProfileInput): Promise<User> =>
    API_CONFIG.useMock
      ? mockApi.updateProfile(input)
      : (await apiClient.patch("/users/me", input)).data,
  search: async (query: string): Promise<User[]> =>
    API_CONFIG.useMock
      ? mockApi.searchUsers(query)
      : (await apiClient.get("/users/search", { params: { q: query } })).data,
  connections: async (id: string, type: "followers" | "following"): Promise<User[]> =>
    API_CONFIG.useMock
      ? mockApi.connections(id, type)
      : (await apiClient.get(`/users/${id}/${type}`)).data,
};
