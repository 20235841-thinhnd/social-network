import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../services/api/auth.api';
import { SESSION_EXPIRED_EVENT, TOKEN_KEY } from '../constants/config';
import type { LoginInput, RegisterInput, User } from '../types';
import { API_CONFIG } from '../constants/config';
import { storageService } from '../../shared/services/storageService';
import { resetSocialScope } from './socialCache';
import { useTheme } from './useTheme';
import { asApiError, getErrorMessage } from '../services/api/apiClient';
import { Button, Card, ErrorNotice } from '../components/ui';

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
  const { isDark } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapError, setBootstrapError] = useState('');
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0);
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
      .catch(error => {
        if (active) {
          if ([401, 403].includes(asApiError(error).status)) {
            authApi.clearSession();
            setUser(null);
            client.clear();
          } else {
            setBootstrapError(
              getErrorMessage(error, 'Could not restore your session. Please try again.')
            );
          }
        }
      })
      .finally(() => {
        if (active) setBootstrapping(false);
      });
    return () => {
      active = false;
    };
  }, [bootstrapAttempt]);

  useEffect(() => {
    const expire = (event: Event) => {
      const token = (event as CustomEvent<{ token: string }>).detail?.token;
      if (!token || token !== localStorage.getItem(TOKEN_KEY)) return;
      resetSocialScope(client);
      authApi.clearSession();
      void client.cancelQueries();
      client.clear();
      setUser(null);
      setBootstrapError('');
      setBootstrapping(false);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
  }, [client]);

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
        setBootstrapError('');
        setBootstrapping(false);
      },
      setUser: updated => {
        authApi.saveSession(updated);
        setUser(updated);
      },
    }),
    [user, isBootstrapping, loginMutation.isPending, registerMutation.isPending]
  );
  return (
    <AuthContext.Provider value={value}>
      {bootstrapError ? (
        <div className="user-app">
          <div className={isDark ? 'dark circlo-dark' : ''}>
            <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
              <Card className="w-full max-w-md p-6">
                <h1 className="text-xl font-bold text-slate-950">Reconnect to your circle</h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Your sign-in is saved. Try again when the server is available.
                </p>
                <ErrorNotice
                  className="mt-4"
                  message={bootstrapError}
                  onRetry={() => {
                    setBootstrapError('');
                    setBootstrapping(true);
                    setBootstrapAttempt(attempt => attempt + 1);
                  }}
                />
                <Button variant="ghost" className="mt-4 w-full" onClick={value.logout}>
                  Sign in with another account
                </Button>
              </Card>
            </main>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
