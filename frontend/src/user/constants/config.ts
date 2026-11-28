export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '/api',
  useMock: import.meta.env.VITE_USE_MOCK_API !== 'false',
  pageSize: 3,
  connectionsPageSize: 20,
};

export const TOKEN_KEY = 'circlo_auth_token';
