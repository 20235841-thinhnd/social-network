import { API_CONFIG, TOKEN_KEY } from '../../constants/config';
import type {
  AuthResponse,
  ForgotPasswordResponse,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  User,
} from '../../types';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
import { storageService } from '../../../shared/services/storageService';
import { isAdmin } from '../../../shared/auth/roles';

function saveSession(user: User) {
  // Bridge to Hang's existing admin entrypoint without changing its components.
  if (isAdmin(user.role)) {
    storageService.createSession({ ...user, role: 'Admin' });
    return;
  }

  // Keep large inline images in the profile store, rather than duplicating them here.
  const session = { ...user, role: 'User' };
  if (session.avatar?.startsWith('data:')) delete session.avatar;
  if (session.cover?.startsWith('data:')) delete session.cover;
  try {
    storageService.createSession(session);
  } catch {
    // A legacy session bridge must not turn a successful user API call into a failure.
    try {
      storageService.clearSession();
    } catch {
      /* Storage may be unavailable; the user token and complete profile remain authoritative. */
    }
  }
}

export const authApi = {
  async login(input: LoginInput): Promise<AuthResponse> {
    const result = API_CONFIG.useMock
      ? await mockApi.login(input)
      : (await apiClient.post<AuthResponse>('/auth/login', input)).data;
    localStorage.setItem(TOKEN_KEY, result.token);
    saveSession(result.user);
    return result;
  },
  async register(input: RegisterInput): Promise<AuthResponse> {
    const result = API_CONFIG.useMock
      ? await mockApi.register(input)
      : (await apiClient.post<AuthResponse>('/auth/register', input)).data;
    localStorage.setItem(TOKEN_KEY, result.token);
    saveSession(result.user);
    return result;
  },
  me: async (): Promise<User> => {
    if (API_CONFIG.useMock && !localStorage.getItem(TOKEN_KEY)) {
      // Preserve existing demo sessions created by Hang's login page.
      const session = storageService.getSession();
      if (session) {
        const id = isAdmin(session.role)
          ? 'ADM-001'
          : session.id === 'USR-1001'
            ? 'u1'
            : session.id;
        localStorage.setItem(TOKEN_KEY, `mock-jwt-${id}`);
      }
    }
    const user = API_CONFIG.useMock
      ? await mockApi.me()
      : (await apiClient.get<User>('/auth/me')).data;
    saveSession(user);
    return user;
  },
  forgotPassword: async (email: string): Promise<ForgotPasswordResponse> =>
    API_CONFIG.useMock
      ? mockApi.forgotPassword(email)
      : (await apiClient.post<ForgotPasswordResponse>('/auth/forgot-password', { email })).data,
  resetPasswordState: (token: string) =>
    API_CONFIG.useMock
      ? mockApi.resetPasswordState(token)
      : { state: 'unavailable' as const, expiresAt: undefined },
  resetPassword: async (input: ResetPasswordInput) => {
    if (!API_CONFIG.useMock)
      throw {
        status: 400,
        message: 'Password reset is not available yet. Please try again later.',
      };
    return mockApi.resetPassword(input);
  },
  saveSession,
  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    storageService.clearSession();
  },
};
