import { API_CONFIG } from '../../constants/config';
import type { Conversation, Message } from '../../types';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
export const messagesApi = {
  list: async (): Promise<Conversation[]> =>
    API_CONFIG.useMock ? mockApi.getConversations() : (await apiClient.get('/conversations')).data,
  send: async (conversationId: string, content: string): Promise<Message> =>
    API_CONFIG.useMock
      ? mockApi.sendMessage(conversationId, content)
      : (await apiClient.post(`/conversations/${conversationId}/messages`, { content })).data,
};
