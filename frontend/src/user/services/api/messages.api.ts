import { API_CONFIG } from '../../constants/config';
import type { Conversation, Message } from '../../types';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
export const messagesApi = {
  list: async (): Promise<Conversation[]> =>
    API_CONFIG.useMock ? mockApi.getConversations() : (await apiClient.get('/conversations')).data,
  start: async (recipientId: string): Promise<Conversation> =>
    API_CONFIG.useMock
      ? mockApi.startConversation(recipientId)
      : (await apiClient.post('/conversations', { recipientId })).data,
  send: async (conversationId: string, content: string): Promise<Message> =>
    API_CONFIG.useMock
      ? mockApi.sendMessage(conversationId, content)
      : (await apiClient.post(`/conversations/${conversationId}/messages`, { content })).data,
  markRead: async (conversationId: string): Promise<{ ok: boolean }> =>
    API_CONFIG.useMock
      ? mockApi.markConversationRead(conversationId)
      : (await apiClient.patch(`/conversations/${conversationId}/read`)).data,
};
