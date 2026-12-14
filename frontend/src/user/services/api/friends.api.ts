import type { FriendshipStatus, User } from '../../types';
import { apiClient } from './apiClient';
import { mapListResponse, mapUserResponse } from './mappers';

export interface FriendRequestItem {
  id: string;
  createdAt: string;
  user: User;
}

export interface FriendRequestsResponse {
  incoming: FriendRequestItem[];
  outgoing: FriendRequestItem[];
}

export const friendsApi = {
  list: async (): Promise<User[]> =>
    mapListResponse((await apiClient.get('/friends')).data, mapUserResponse),
  requests: async (): Promise<FriendRequestsResponse> => {
    const data = (await apiClient.get('/friends/requests')).data as {
      incoming?: Array<{ id: string; createdAt: string; user: unknown }>;
      outgoing?: Array<{ id: string; createdAt: string; user: unknown }>;
    };
    return {
      incoming: (data.incoming ?? []).map(item => ({
        id: item.id,
        createdAt: item.createdAt,
        user: mapUserResponse(item.user),
      })),
      outgoing: (data.outgoing ?? []).map(item => ({
        id: item.id,
        createdAt: item.createdAt,
        user: mapUserResponse(item.user),
      })),
    };
  },
  sendRequest: async (recipientId: string): Promise<{ status: FriendshipStatus }> =>
    (await apiClient.post('/friends/request', { recipientId })).data,
  respond: async (
    requesterId: string,
    action: 'ACCEPT' | 'REJECT'
  ): Promise<{ status: FriendshipStatus }> =>
    (await apiClient.post('/friends/respond', { requesterId, action })).data,
  remove: async (userId: string): Promise<{ status: FriendshipStatus }> =>
    (await apiClient.delete(`/friends/${encodeURIComponent(userId)}`)).data,
};
