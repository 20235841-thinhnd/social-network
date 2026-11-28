import { API_CONFIG } from '../../constants/config';
import type { Paginated, UpdateProfileInput, User } from '../../types';
import { normalizePage } from '../../utils/pagination';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';

export const usersApi = {
  getUser: async (id: string): Promise<User> =>
    API_CONFIG.useMock ? mockApi.getUser(id) : (await apiClient.get(`/users/${id}`)).data,
  updateProfile: async (input: UpdateProfileInput): Promise<User> =>
    API_CONFIG.useMock
      ? mockApi.updateProfile(input)
      : (await apiClient.patch('/users/me', input)).data,
  search: async (query: string): Promise<User[]> =>
    API_CONFIG.useMock
      ? mockApi.searchUsers(query)
      : (await apiClient.get('/users/search', { params: { q: query } })).data,
  connections: async (
    id: string,
    type: 'followers' | 'following',
    page = 1,
    limit = API_CONFIG.connectionsPageSize
  ): Promise<Paginated<User>> => {
    const response = API_CONFIG.useMock
      ? await mockApi.connections(id, type, page, limit)
      : (
          await apiClient.get<Paginated<User> | User[]>(`/users/${id}/${type}`, {
            params: { page, limit },
          })
        ).data;
    return normalizePage(response, page, limit);
  },
};
