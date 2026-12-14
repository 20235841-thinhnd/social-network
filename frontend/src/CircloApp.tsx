import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Navigate, Outlet, RouterProvider, createBrowserRouter, useLocation } from 'react-router';
import { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './user/hooks/useAuth';
import { ThemeProvider, useTheme } from './user/hooks/useTheme';
import { isAdmin } from './shared/auth/roles';
import { LoadingState } from './user/components/ui';
import { UserLayout } from './user/layouts/UserLayout';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './user/pages/AuthPages';
import { HomePage } from './user/pages/HomePage';
import { ConnectionsPage } from './user/pages/ConnectionsPage';
import { MessagesPage } from './user/pages/MessagesPage';
import { NotificationsPage } from './user/pages/NotificationsPage';
import { EditProfilePage, ProfilePage } from './user/pages/ProfilePages';
import { SearchPage } from './user/pages/SearchPage';
import { SettingsPage } from './user/pages/SettingsPage';
import { NotFoundPage } from './user/pages/NotFoundPage';
import { SavedPostsPage } from './user/pages/SavedPostsPage';
import { PostPage } from './user/pages/PostPage';

const client = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
const AdminApp = lazy(() => import('./App'));

function UserScope() {
  const { isDark } = useTheme();
  return (
    <div className="user-app">
      <div className={isDark ? 'dark circlo-dark' : ''}>
        <Outlet />
      </div>
    </div>
  );
}

function ProtectedRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();
  const { isDark } = useTheme();
  const location = useLocation();
  if (isBootstrapping)
    return (
      <div className="user-app">
        <div className={isDark ? 'dark circlo-dark' : ''}>
          <LoadingState />
        </div>
      </div>
    );
  return isAuthenticated ? (
    <Outlet />
  ) : (
    <Navigate
      to="/login"
      state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      replace
    />
  );
}

function AdminRoute() {
  const { user, logout } = useAuth();
  const { isDark } = useTheme();
  return isAdmin(user?.role) ? (
    <Suspense
      fallback={
        <div className="user-app">
          <div className={isDark ? 'dark circlo-dark' : ''}>
            <LoadingState />
          </div>
        </div>
      }
    >
      <AdminApp onLogout={logout} />
    </Suspense>
  ) : (
    <Navigate to="/" replace />
  );
}

const router = createBrowserRouter([
  {
    Component: UserScope,
    children: [
      { path: '/login', Component: LoginPage },
      { path: '/register', Component: RegisterPage },
      { path: '/forgot-password', Component: ForgotPasswordPage },
      { path: '/reset-password', Component: ResetPasswordPage },
    ],
  },
  {
    Component: ProtectedRoute,
    children: [
      { path: '/admin/*', Component: AdminRoute },
      {
        Component: UserScope,
        children: [
          {
            Component: UserLayout,
            children: [
              { path: '/', Component: HomePage },
              { path: '/posts/:id', Component: PostPage },
              { path: '/saved', Component: SavedPostsPage },
              { path: '/profile/edit', Component: EditProfilePage },
              { path: '/profile/:id', Component: ProfilePage },
              { path: '/profile/:id/followers', element: <ConnectionsPage type="followers" /> },
              { path: '/profile/:id/following', element: <ConnectionsPage type="following" /> },
              { path: '/search', Component: SearchPage },
              { path: '/notifications', Component: NotificationsPage },
              { path: '/messages', Component: MessagesPage },
              { path: '/settings', Component: SettingsPage },
            ],
          },
        ],
      },
    ],
  },
  { Component: UserScope, children: [{ path: '*', Component: NotFoundPage }] },
]);

export default function CircloApp() {
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
