import { API_CONFIG } from '../../constants/config';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
export const commentsApi = {
  create: async (postId: string, content: string, parentId?: string) =>
    API_CONFIG.useMock
      ? mockApi.comment(postId, content, parentId)
      : (await apiClient.post(`/posts/${postId}/comments`, { content, parentId })).data,
  delete: async (commentId: string) =>
    API_CONFIG.useMock
      ? mockApi.deleteComment(commentId)
      : (await apiClient.delete(`/comments/${commentId}`)).data,
};
