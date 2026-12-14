import { API_CONFIG } from '../../constants/config';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
import { mapCommentLikeResponse } from './mappers';
export const likesApi = {
  toggle: async (postId: string, isLiked?: boolean) =>
    API_CONFIG.useMock
      ? mockApi.toggleLike(postId)
      : mapCommentLikeResponse(
          (
            await apiClient.post(
              `/posts/${encodeURIComponent(postId)}/like`,
              isLiked === undefined ? {} : { isLiked }
            )
          ).data
        ),
};
