import { API_CONFIG } from '../../constants/config';
import type { FollowRequest } from '../../types';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
import { mapUserResponse } from './mappers';

export const followsApi = {
  toggle: async (userId: string) =>
    API_CONFIG.useMock
      ? mockApi.toggleFollow(userId)
      : (await apiClient.post(`/users/${encodeURIComponent(userId)}/follow`)).data,
  listRequests: async (): Promise<FollowRequest[]> => {
    if (API_CONFIG.useMock) return mockApi.getFollowRequests();
    const { data } = await apiClient.get<{
      data: Array<{ id: string; requester: unknown; createdAt: string }>;
    }>('/follow-requests');
    return (data?.data ?? []).map(item => ({
      id: String(item.id),
      requester: mapUserResponse(item.requester),
      createdAt: String(item.createdAt),
    }));
  },
  acceptRequest: async (requestId: string) =>
    API_CONFIG.useMock
      ? mockApi.acceptFollowRequest(requestId)
      : (await apiClient.post(`/follow-requests/${encodeURIComponent(requestId)}/accept`)).data,
  rejectRequest: async (requestId: string) =>
    API_CONFIG.useMock
      ? mockApi.rejectFollowRequest(requestId)
      : (await apiClient.post(`/follow-requests/${encodeURIComponent(requestId)}/reject`)).data,
};
