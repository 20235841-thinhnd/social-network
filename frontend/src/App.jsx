import { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import LoginPage from './shared/auth/LoginPage';
import Modal from './shared/components/Modal';
import { storageService } from './shared/services/storageService';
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
import UserHomePage from './user/UserHomePage';

export default function App({ onLogout }) {
  const [session, setSession] = useState(storageService.getSession());
  const [page, setPage] = useState('dashboard');
  const [data, setData] = useState(storageService.loadData);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  useEffect(() => storageService.saveData(data), [data]);
  const logout = () => {
    storageService.clearSession();
    setSession(null);
    onLogout?.();
  };
  const showToast = message => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  };
  const handleUserAction = (action, user) => {
    const nextStatus =
      action === 'lock' ? 'Tạm khóa' : action === 'unlock' ? 'Hoạt động' : 'Cảnh báo';
    const actionLabel =
      action === 'lock'
        ? 'Khóa tài khoản'
        : action === 'unlock'
          ? 'Mở khóa tài khoản'
          : 'Gửi cảnh báo';
    setData(current => ({
      ...current,
      users: current.users.map(item =>
        item.id === user.id ? { ...item, status: nextStatus } : item
      ),
      notifications:
        action === 'warning'
          ? [
              {
                id: Date.now(),
                title: 'Cảnh báo vi phạm',
                content: `Đã gửi cảnh báo đến ${user.name}.`,
                time: 'Vừa xong',
                read: true,
                type: 'Cảnh báo',
              },
              ...current.notifications,
            ]
          : current.notifications,
      logs: [
        {
          id: `LOG-${Date.now()}`,
          admin: 'Maya Chen',
          action: actionLabel,
          target: user.id,
          detail: `${actionLabel} ${user.name}`,
          time: new Date().toLocaleString('vi-VN'),
        },
        ...current.logs,
      ],
    }));
    setModal(current => ({ ...current, status: nextStatus }));
    showToast(`${actionLabel} ${user.name} thành công`);
  };
  if (!session)
    return (
      <LoginPage
        onLogin={account => {
          storageService.createSession(account);
          setSession(account);
        }}
      />
    );
  if (session.role !== 'Admin') return <UserHomePage session={session} onLogout={logout} />;
  const shared = { data, setData, onOpen: setModal };
  const pages = {
    dashboard: <DashboardPage data={data} onOpen={setModal} />,
    users: <UserManagementPage {...shared} />,
    posts: <PostManagementPage {...shared} />,
    comments: <CommentManagementPage {...shared} />,
    messages: <MessageManagementPage {...shared} />,
    roles: <RoleManagementPage {...shared} />,
    reports: <ReportsPage {...shared} />,
    notifications: <NotificationsPage data={data} setData={setData} onOpen={setModal} />,
    logs: <ActivityLogsPage data={data} onOpen={setModal} />,
    settings: <SettingsPage />,
    profile: (
      <AdminProfilePage
        mode="profile"
        onReset={() => {
          if (confirm('Khôi phục dữ liệu mẫu?')) setData(storageService.resetData());
        }}
      />
    ),
    password: (
      <AdminProfilePage
        mode="password"
        onReset={() => {
          if (confirm('Khôi phục dữ liệu mẫu?')) setData(storageService.resetData());
        }}
      />
    ),
  };
  return (
    <AdminLayout page={page} setPage={setPage} data={data} setData={setData} onLogout={logout}>
      {pages[page]}
      {modal && (
        <Modal
          title="Thông tin chi tiết"
          item={modal}
          onClose={() => setModal(null)}
          onUserAction={handleUserAction}
        />
      )}
      {toast && (
        <div className="app-toast">
          <CheckCircle2 />
          <span>
            <b>Thao tác thành công</b>
            <small>{toast}</small>
          </span>
          <button onClick={() => setToast(null)}>
            <X />
          </button>
        </div>
      )}
    </AdminLayout>
  );
}
