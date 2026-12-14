import axios from 'axios';
import { API_CONFIG, SESSION_EXPIRED_EVENT, TOKEN_KEY } from '../../constants/config';
import type { ApiErrorShape } from '../../types';

export const apiClient = axios.create({
  baseURL: API_CONFIG.baseUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20_000,
});

apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  error => {
    if (!API_CONFIG.useMock && axios.isAxiosError(error) && error.response?.status === 401) {
      const token = localStorage.getItem(TOKEN_KEY);
      const authorization = error.config?.headers?.Authorization;
      const isPublicAuth =
        /\/auth\/(login|register|forgot-password|reset-password|logout)(?:[/?]|$)/.test(
          error.config?.url ?? ''
        );
      // A response from the previous account must not log out the current one.
      if (!isPublicAuth && token && authorization === `Bearer ${token}`) {
        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { token } }));
      }
    }
    return Promise.reject(asApiError(error));
  }
);

export function asApiError(error: unknown): ApiErrorShape {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const message = error.response?.data?.message;
    return {
      message: typeof message === 'string' && message.trim() ? message : error.message,
      status: error.response?.status ?? 0,
    };
  }
  if (typeof error === 'object' && error && 'message' in error) {
    return {
      message: typeof error.message === 'string' ? error.message : 'Something went wrong',
      status: 'status' in error && typeof error.status === 'number' ? error.status : 500,
    };
  }
  return { message: 'Something went wrong', status: 500 };
}

export function getErrorMessage(error: unknown, fallback: string): string {
  const normalized = asApiError(error);
  if (normalized.status === 0) {
    return 'Unable to reach the server. Check your connection and try again.';
  }
  if (normalized.status === 401) {
    return 'Your session has expired. Sign in again before trying again.';
  }
  if (normalized.status === 429) {
    return 'Too many requests. Wait a moment and try again.';
  }
  if (normalized.status >= 500) return fallback;
  return normalized.message.trim() || fallback;
}
