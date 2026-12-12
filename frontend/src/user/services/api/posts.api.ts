import { API_CONFIG } from '../../constants/config';
import type { CreatePostInput, Paginated, Post, PostPrivacy } from '../../types';
import { normalizePage } from '../../utils/pagination';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';

export const postsApi = {
  getNewsFeed: async (page: number, limit: number): Promise<Paginated<Post>> => {
    const response = API_CONFIG.useMock
      ? await mockApi.feed(page, limit)
      : (await apiClient.get<Paginated<Post>>('/posts/feed', { params: { page, limit } })).data;
    return normalizePage(response, page, limit);
  },
  createPost: async (input: CreatePostInput): Promise<Post> =>
    API_CONFIG.useMock ? mockApi.createPost(input) : (await apiClient.post('/posts', input)).data,
  updatePost: async (id: string, content: string, privacy?: PostPrivacy): Promise<Post> =>
    API_CONFIG.useMock
      ? mockApi.updatePost(id, content, privacy)
      : (await apiClient.patch(`/posts/${id}`, { content, ...(privacy ? { privacy } : {}) })).data,
  deletePost: async (id: string) =>
    API_CONFIG.useMock ? mockApi.deletePost(id) : (await apiClient.delete(`/posts/${id}`)).data,
  getUserPosts: async (id: string): Promise<Post[]> =>
    API_CONFIG.useMock ? mockApi.userPosts(id) : (await apiClient.get(`/users/${id}/posts`)).data,
};
