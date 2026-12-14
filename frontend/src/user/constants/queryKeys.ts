import { API_CONFIG } from './config';

export const connectionPagesKey = (id: string, type: 'followers' | 'following') =>
  ['connections', id, type, 'pages', API_CONFIG.connectionsPageSize] as const;
