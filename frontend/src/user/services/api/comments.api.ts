import { API_CONFIG } from '../../constants/config';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
import type { Comment, CommentLikeResult } from '../../types';
import { mapCommentLikeResponse, mapCommentResponse } from './mappers';
export const commentsApi = {
  update: async (commentId: string, content: string): Promise<Comment> => {
    if (API_CONFIG.useMock) return mockApi.updateComment(commentId, content);
    const result = mapCommentResponse(
      (await apiClient.patch(`/comments/${encodeURIComponent(commentId)}`, { content })).data
    );
    // Keep the successful edit marker for this session until BE returns editedAt.
    return { ...result, editedAt: result.editedAt ?? new Date().toISOString() };
  },
  like: async (commentId: string, isLiked?: boolean): Promise<CommentLikeResult> =>
    API_CONFIG.useMock
      ? mockApi.likeComment(commentId, isLiked ?? true)
      : mapCommentLikeResponse(
          (
            await apiClient.post(
              `/comments/${encodeURIComponent(commentId)}/like`,
              isLiked === undefined ? {} : { isLiked }
            )
          ).data
        ),
  create: async (postId: string, content: string, parentId?: string): Promise<Comment> =>
    API_CONFIG.useMock
      ? mockApi.comment(postId, content, parentId)
      : mapCommentResponse(
          (
            await apiClient.post(`/posts/${encodeURIComponent(postId)}/comments`, {
              content,
              ...(parentId ? { parentId } : {}),
            })
          ).data
        ),
  delete: async (commentId: string) =>
    API_CONFIG.useMock
      ? mockApi.deleteComment(commentId)
      : (await apiClient.delete(`/comments/${encodeURIComponent(commentId)}`)).data,
};
