import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Navigate, Outlet, RouterProvider, createBrowserRouter, useLocation } from 'react-router';
import { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './user/hooks/useAuth';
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
import { FriendsPage } from './user/pages/FriendsPage';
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
  return (
    <div className="user-app">
      <Outlet />
    </div>
  );
}

function ProtectedRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();
  const location = useLocation();
  if (isBootstrapping)
    return (
      <div className="user-app">
        <LoadingState />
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
  return isAdmin(user?.role) ? (
    <Suspense
      fallback={
        <div className="user-app">
          <LoadingState />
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
              { path: '/friends', Component: FriendsPage },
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
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  );
}
