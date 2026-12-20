import { apiClient } from '../../user/services/api/apiClient';

// Mọi API Admin. apiClient tự gắn "Authorization: Bearer <token>" và chuẩn hóa lỗi
// thành { message, status }.
const data = request => request.then(response => response.data);

export const adminApi = {
  stats: ({ days = 7 } = {}) => data(apiClient.get('/admin/stats', { params: { days } })),

  users: ({ page = 1, limit = 8, q = '', status = '', role = '' } = {}) =>
    data(apiClient.get('/admin/users', { params: { page, limit, q, status, role } })),
  setUserStatus: (id, status, reason = '') =>
    data(apiClient.patch(`/admin/users/${id}/status`, { status, reason })),
  setUserRole: (id, role) => data(apiClient.patch(`/admin/users/${id}/role`, { role })),

  posts: ({ page = 1, limit = 8, q = '', status = '', aiFlagged } = {}) =>
    data(apiClient.get('/admin/posts', { params: { page, limit, q, status, aiFlagged } })),
  setPostStatus: (id, status, reason = '') =>
    data(apiClient.patch(`/admin/posts/${id}/status`, { status, reason })),

  comments: ({ page = 1, limit = 8, q = '', status = '', aiFlagged } = {}) =>
    data(apiClient.get('/admin/comments', { params: { page, limit, q, status, aiFlagged } })),
  setCommentStatus: (id, status, reason = '') =>
    data(apiClient.patch(`/admin/comments/${id}/status`, { status, reason })),

  reports: ({ status = '', type = '' } = {}) =>
    data(apiClient.get('/admin/reports', { params: { status, type } })),
  setReportStatus: (id, status, { note = '', action = 'NONE' } = {}) =>
    data(apiClient.patch(`/admin/reports/${id}`, { status, note, action })),

  logs: ({ limit = 200 } = {}) => data(apiClient.get('/admin/logs', { params: { limit } })),

  broadcasts: () => data(apiClient.get('/admin/notifications', { params: { limit: 100 } })),
  broadcast: ({ title, content, audience = 'ALL', user = '', type = 'SYSTEM' }) =>
    data(
      apiClient.post('/admin/notifications/broadcast', { title, content, audience, user, type })
    ),

  settings: () => data(apiClient.get('/admin/settings')),
  saveSettings: settings => data(apiClient.put('/admin/settings', settings)),

  updateProfile: ({ name, bio }) => data(apiClient.patch('/users/me', { name, bio })),
  changePassword: ({ currentPassword, newPassword }) =>
    data(apiClient.post('/auth/change-password', { currentPassword, newPassword })),
};

// Khóa cache React Query dùng chung giữa các trang Admin.
export const adminKeys = {
  all: ['admin'],
  stats: days => ['admin', 'stats', days],
  users: params => ['admin', 'users', params],
  posts: params => ['admin', 'posts', params],
  comments: params => ['admin', 'comments', params],
  reports: ['admin', 'reports'],
  logs: ['admin', 'logs'],
  broadcasts: ['admin', 'broadcasts'],
  settings: ['admin', 'settings'],
};
