import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../services/api/auth.api';
import { TOKEN_KEY } from '../constants/config';
import type { LoginInput, RegisterInput, User } from '../types';
import { API_CONFIG } from '../constants/config';
import { storageService } from '../../shared/services/storageService';
import { resetSocialScope } from './socialCache';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => void;
  setUser: (user: User) => void;
  isPending: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isBootstrapping, setBootstrapping] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_KEY) || (API_CONFIG.useMock && storageService.getSession()))
  );
  useEffect(() => {
    if (!isBootstrapping) return;
    let active = true;
    authApi
      .me()
      .then(restored => {
        if (active) setUser(restored);
      })
      .catch(() => {
        if (active) {
          authApi.logout();
          setUser(null);
          client.clear();
        }
      })
      .finally(() => {
        if (active) setBootstrapping(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loginMutation = useMutation({ mutationFn: authApi.login });
  const registerMutation = useMutation({ mutationFn: authApi.register });
  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isBootstrapping,
      isPending: loginMutation.isPending || registerMutation.isPending,
      login: async input => {
        const result = await loginMutation.mutateAsync(input);
        resetSocialScope(client);
        client.clear();
        setUser(result.user);
        return result.user;
      },
      register: async input => {
        const result = await registerMutation.mutateAsync(input);
        resetSocialScope(client);
        client.clear();
        setUser(result.user);
        return result.user;
      },
      logout: () => {
        resetSocialScope(client);
        authApi.logout();
        client.cancelQueries();
        client.clear();
        setUser(null);
      },
      setUser: updated => {
        authApi.saveSession(updated);
        setUser(updated);
      },
    }),
    [user, isBootstrapping, loginMutation.isPending, registerMutation.isPending]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
