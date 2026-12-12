import { API_CONFIG } from '../../constants/config';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
import type { Comment, CommentLikeResult } from '../../types';
export const commentsApi = {
  update: async (commentId: string, content: string): Promise<Comment> =>
    API_CONFIG.useMock
      ? mockApi.updateComment(commentId, content)
      : (await apiClient.patch<Comment>(`/comments/${commentId}`, { content })).data,
  like: async (commentId: string, isLiked: boolean): Promise<CommentLikeResult> =>
    API_CONFIG.useMock
      ? mockApi.likeComment(commentId, isLiked)
      : (await apiClient.post<CommentLikeResult>(`/comments/${commentId}/like`, { isLiked })).data,
  create: async (postId: string, content: string, parentId?: string) =>
    API_CONFIG.useMock
      ? mockApi.comment(postId, content, parentId)
      : (await apiClient.post(`/posts/${postId}/comments`, { content, parentId })).data,
  delete: async (commentId: string) =>
    API_CONFIG.useMock
      ? mockApi.deleteComment(commentId)
      : (await apiClient.delete(`/comments/${commentId}`)).data,
};
