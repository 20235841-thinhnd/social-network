import { API_CONFIG } from '../../constants/config';
import type { CreatePostInput, Paginated, Post, PostPrivacy } from '../../types';
import { normalizePage } from '../../utils/pagination';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
import { mapListResponse, mapPageResponse, mapPostResponse } from './mappers';

export const postsApi = {
  getPost: async (id: string, signal?: AbortSignal): Promise<Post> =>
    API_CONFIG.useMock
      ? mockApi.getPost(id)
      : mapPostResponse((await apiClient.get(`/posts/${encodeURIComponent(id)}`, { signal })).data),
  getNewsFeed: async (page: number, limit: number): Promise<Paginated<Post>> => {
    if (API_CONFIG.useMock) return normalizePage(await mockApi.feed(page, limit), page, limit);
    const { data } = await apiClient.get('/posts/feed', { params: { page, limit } });
    return mapPageResponse(data, mapPostResponse, page, limit);
  },
  createPost: async (input: CreatePostInput): Promise<Post> =>
    API_CONFIG.useMock
      ? mockApi.createPost(input)
      : mapPostResponse((await apiClient.post('/posts', input)).data),
  updatePost: async (id: string, content: string, privacy?: PostPrivacy): Promise<Post> =>
    API_CONFIG.useMock
      ? mockApi.updatePost(id, content, privacy)
      : mapPostResponse(
          (
            await apiClient.patch(`/posts/${encodeURIComponent(id)}`, {
              content,
              ...(privacy ? { privacy } : {}),
            })
          ).data
        ),
  deletePost: async (id: string) =>
    API_CONFIG.useMock
      ? mockApi.deletePost(id)
      : (await apiClient.delete(`/posts/${encodeURIComponent(id)}`)).data,
  getUserPosts: async (id: string): Promise<Post[]> =>
    API_CONFIG.useMock
      ? mockApi.userPosts(id)
      : mapListResponse(
          (await apiClient.get(`/users/${encodeURIComponent(id)}/posts`)).data,
          mapPostResponse
        ),
};
