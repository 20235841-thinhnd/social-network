import { API_CONFIG } from '../../constants/config';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
export const likesApi = {
  toggle: async (postId: string) =>
    API_CONFIG.useMock
      ? mockApi.toggleLike(postId)
      : (await apiClient.post(`/posts/${postId}/like`)).data,
};
