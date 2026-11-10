import { Navigate, Outlet, createBrowserRouter } from "react-router";
import { LoadingState } from "../components/ui";
import { UserLayout } from "../layouts/UserLayout";
import { AdminLayout } from "../layouts/AdminLayout";
import { AdminPage } from "../pages/AdminPage";
import { AdminManagementPage, AdminSettingsPage } from "../pages/AdminManagementPages";
import { ForgotPasswordPage, LoginPage, RegisterPage } from "../pages/AuthPages";
import { ConnectionsPage } from "../pages/ConnectionsPage";
import { HomePage } from "../pages/HomePage";
import { MessagesPage } from "../pages/MessagesPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { NotificationsPage } from "../pages/NotificationsPage";
import { EditProfilePage, ProfilePage } from "../pages/ProfilePages";
import { SearchPage } from "../pages/SearchPage";
import { SettingsPage } from "../pages/SettingsPage";
import { useAuth } from "../hooks/useAuth";

function ProtectedRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();
  if (isBootstrapping) return <LoadingState label="Opening your circle…" />;
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

function AdminRoute() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "ADMIN";
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />;
}

export const router = createBrowserRouter([
  { path: "/login", Component: LoginPage },
  { path: "/register", Component: RegisterPage },
  { path: "/forgot-password", Component: ForgotPasswordPage },
  {
    Component: ProtectedRoute,
    children: [
      {
        Component: UserLayout,
        children: [
          { path: "/", Component: HomePage },
          { path: "/profile/edit", Component: EditProfilePage },
          { path: "/profile/:id", Component: ProfilePage },
          {
            path: "/profile/:id/followers",
            element: <ConnectionsPage type="followers" />,
          },
          {
            path: "/profile/:id/following",
            element: <ConnectionsPage type="following" />,
          },
          { path: "/search", Component: SearchPage },
          { path: "/notifications", Component: NotificationsPage },
          { path: "/messages", Component: MessagesPage },
          { path: "/settings", Component: SettingsPage },
        ],
      },
      {
        Component: AdminRoute,
        children: [
          {
            path: "/admin",
            Component: AdminLayout,
            children: [
              { index: true, Component: AdminPage },
              {
                path: "users",
                element: <AdminManagementPage resource="users" />,
              },
              {
                path: "posts",
                element: <AdminManagementPage resource="posts" />,
              },
              {
                path: "comments",
                element: <AdminManagementPage resource="comments" />,
              },
              {
                path: "reports",
                element: <AdminManagementPage resource="reports" />,
              },
              { path: "settings", Component: AdminSettingsPage },
            ],
          },
        ],
      },
    ],
  },
  { path: "*", Component: NotFoundPage },
]);
