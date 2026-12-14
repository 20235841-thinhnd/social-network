import { API_CONFIG } from '../../constants/config';
import type { Paginated, UpdateProfileInput, User, UserSettings } from '../../types';
import { normalizePage } from '../../utils/pagination';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
import { mapListResponse, mapPageResponse, mapUserResponse } from './mappers';

export const usersApi = {
  getUser: async (id: string): Promise<User> =>
    API_CONFIG.useMock
      ? mockApi.getUser(id)
      : mapUserResponse((await apiClient.get(`/users/${encodeURIComponent(id)}`)).data),
  updateProfile: async (input: UpdateProfileInput): Promise<User> =>
    API_CONFIG.useMock
      ? mockApi.updateProfile(input)
      : mapUserResponse(
          (
            await apiClient.patch('/users/me', {
              name: input.name.trim(),
              bio: input.bio.trim(),
              ...(input.avatar === undefined ? {} : { avatar: input.avatar }),
              ...(input.cover === undefined ? {} : { cover: input.cover }),
            })
          ).data
        ),
  search: async (query: string): Promise<User[]> =>
    API_CONFIG.useMock
      ? mockApi.searchUsers(query)
      : mapListResponse(
          (await apiClient.get('/users/search', { params: { q: query.trim() } })).data,
          mapUserResponse
        ),
  connections: async (
    id: string,
    type: 'followers' | 'following',
    page = 1,
    limit = API_CONFIG.connectionsPageSize
  ): Promise<Paginated<User>> => {
    if (API_CONFIG.useMock)
      return normalizePage(await mockApi.connections(id, type, page, limit), page, limit);
    const { data } = await apiClient.get(`/users/${encodeURIComponent(id)}/${type}`, {
      params: { page, limit },
    });
    return mapPageResponse(data, mapUserResponse, page, limit);
  },
  getSettings: async (): Promise<UserSettings> => {
    if (API_CONFIG.useMock) return mockApi.getSettings();
    const { data } = await apiClient.get<UserSettings>('/users/me/settings');
    return {
      isPrivate: data.isPrivate === true,
      emailNotifications: data.emailNotifications !== false,
      pushNotifications: data.pushNotifications !== false,
      darkMode: data.darkMode === true,
    };
  },
  updateSettings: async (
    input: Partial<UserSettings>
  ): Promise<{ settings: UserSettings; user?: User }> => {
    if (API_CONFIG.useMock) return mockApi.updateSettings(input);
    const { data } = await apiClient.patch<{ settings: UserSettings; user?: unknown }>(
      '/users/me/settings',
      input
    );
    return {
      settings: data.settings,
      user: data.user ? mapUserResponse(data.user) : undefined,
    };
  },
};
