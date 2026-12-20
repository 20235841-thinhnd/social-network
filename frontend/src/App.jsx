import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import AdminLayout from './admin/layout/AdminLayout';
import DashboardPage from './admin/dashboard/DashboardPage';
import UserManagementPage from './admin/users/UserManagementPage';
import PostManagementPage from './admin/posts/PostManagementPage';
import CommentManagementPage from './admin/comments/CommentManagementPage';
import MessageManagementPage from './admin/messages/MessageManagementPage';
import RoleManagementPage from './admin/roles/RoleManagementPage';
import ReportsPage from './admin/reports/ReportsPage';
import NotificationsPage from './admin/notifications/NotificationsPage';
import ActivityLogsPage from './admin/logs/ActivityLogsPage';
import SettingsPage from './admin/settings/SettingsPage';
import AdminProfilePage from './admin/profile/AdminProfilePage';

// Cửa vào của Cổng quản trị. CircloApp đã kiểm tra đăng nhập + quyền ADMIN qua AdminRoute,
// nên ở đây chỉ còn điều hướng giữa các trang và toast. Mỗi trang tự quản lý cửa sổ chi tiết
// (bấm vào bản ghi để xem) và các thao tác của nó.
export default function App({ onLogout }) {
  const [page, setPage] = useState('dashboard');
  const [toast, setToast] = useState(null);

  // Hủy hẹn giờ của toast trước, nếu không nó sẽ xóa luôn toast mới khi admin thao tác liên tiếp.
  const toastTimer = useRef();
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  const notify = (message, type = 'success') => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = window.setTimeout(() => setToast(null), type === 'error' ? 5000 : 3200);
  };

  const shared = { notify };
  const pages = {
    dashboard: <DashboardPage {...shared} />,
    users: <UserManagementPage {...shared} />,
    posts: <PostManagementPage {...shared} />,
    comments: <CommentManagementPage {...shared} />,
    messages: <MessageManagementPage {...shared} />,
    roles: <RoleManagementPage {...shared} />,
    reports: <ReportsPage {...shared} />,
    notifications: <NotificationsPage {...shared} />,
    logs: <ActivityLogsPage {...shared} />,
    settings: <SettingsPage {...shared} />,
    profile: <AdminProfilePage mode="profile" {...shared} />,
    password: <AdminProfilePage mode="password" {...shared} />,
  };

  return (
    <AdminLayout page={page} setPage={setPage} onLogout={onLogout}>
      {pages[page]}
      {toast && (
        <div className={`app-toast ${toast.type === 'error' ? 'error' : ''}`}>
          {toast.type === 'error' ? <AlertTriangle /> : <CheckCircle2 />}
          <span>
            <b>{toast.type === 'error' ? 'Thao tác thất bại' : 'Thao tác thành công'}</b>
            <small>{toast.message}</small>
          </span>
          <button onClick={() => setToast(null)}>
            <X />
          </button>
        </div>
      )}
    </AdminLayout>
  );
}
