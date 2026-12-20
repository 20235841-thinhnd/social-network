// Chuyển dữ liệu backend (mã tiếng Anh, createdAt...) sang dạng giao diện Admin hiển thị
// (nhãn tiếng Việt — CSS của Badge dựa vào chính các nhãn này).

export const USER_STATUS = { ACTIVE: 'Hoạt động', WARNING: 'Cảnh báo', LOCKED: 'Tạm khóa' };
export const USER_ROLE = { ADMIN: 'Admin', USER: 'User' };
export const CONTENT_STATUS = { PUBLISHED: 'Hiển thị', REPORTED: 'Bị báo cáo', HIDDEN: 'Đã ẩn' };
export const PRIVACY = { PUBLIC: 'Công khai', FRIENDS: 'Bạn bè', PRIVATE: 'Chỉ mình tôi' };
export const REPORT_STATUS = {
  PENDING: 'Chờ xử lý',
  IN_REVIEW: 'Đang xử lý',
  RESOLVED: 'Đã xử lý',
  REJECTED: 'Từ chối',
};
export const REPORT_TYPE = {
  POST: 'Bài viết',
  COMMENT: 'Bình luận',
  USER: 'Tài khoản',
  MESSAGE: 'Tin nhắn',
};
export const REPORT_ACTION = {
  NONE: 'Không áp dụng biện pháp',
  HIDE_CONTENT: 'Ẩn nội dung',
  WARN_USER: 'Cảnh báo người vi phạm',
  LOCK_USER: 'Khóa tài khoản người vi phạm',
};
export const BROADCAST_AUDIENCE = {
  ALL: 'Toàn hệ thống',
  WARNING: 'Nhóm đang bị cảnh báo',
  USER: 'Một người dùng',
};

/** Hỏi lý do khi khóa / cảnh báo tài khoản. Trả về null nếu admin bấm Hủy. */
export const askStatusReason = (status, name) => {
  if (status === 'ACTIVE') return confirm(`Mở khóa tài khoản ${name}?`) ? '' : null;
  const label = status === 'LOCKED' ? 'khóa' : 'cảnh báo';
  return window.prompt(`Lý do ${label} tài khoản ${name}?`, 'Vi phạm tiêu chuẩn cộng đồng');
};

export const formatDateTime = value =>
  value ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '';
export const formatDate = value => (value ? new Date(value).toLocaleDateString('vi-VN') : '');

export const initials = name =>
  String(name || '?')
    .split(' ')
    .filter(Boolean)
    .map(part => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

export const mapUser = user => ({
  id: user.id,
  name: user.name,
  username: user.username,
  email: user.email,
  avatar: initials(user.name),
  role: USER_ROLE[user.role] || user.role,
  roleCode: user.role,
  status: USER_STATUS[user.status] || user.status,
  statusCode: user.status,
  statusReason: user.statusReason || '',
  followers: user.followersCount ?? 0,
  following: user.followingCount ?? 0,
  posts: user.postsCount ?? 0,
  joined: formatDate(user.createdAt),
  lastLogin: user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Chưa đăng nhập',
});

const authorName = author => (author ? `${author.name} (@${author.username})` : 'Tài khoản đã xóa');

export const mapPost = post => ({
  id: post.id,
  content: post.content || '(Không có nội dung chữ)',
  aiFlagged: post.aiFlagged === true,
  image: post.image,
  author: authorName(post.author),
  authorStatus: USER_STATUS[post.author?.status] || '',
  privacy: PRIVACY[post.privacy] || post.privacy,
  likes: post.likesCount,
  comments: post.commentsCount,
  reports: post.reportsCount,
  status: CONTENT_STATUS[post.status] || post.status,
  statusCode: post.status,
  moderationReason: post.moderationReason,
  moderatedBy: post.moderatedBy,
  date: formatDateTime(post.createdAt),
});

export const mapComment = comment => ({
  id: comment.id,
  content: comment.content,
  aiFlagged: comment.aiFlagged === true,
  author: authorName(comment.author),
  post: comment.post?.content || comment.post?.id,
  kind: comment.isReply ? 'Trả lời' : 'Bình luận',
  likes: comment.likesCount,
  status: CONTENT_STATUS[comment.status] || comment.status,
  statusCode: comment.status,
  moderationReason: comment.moderationReason,
  moderatedBy: comment.moderatedBy,
  date: formatDateTime(comment.createdAt),
});

export const mapReport = report => {
  const reporter = report.reporterId;
  return {
    id: report.id,
    type: REPORT_TYPE[report.type] || report.type,
    typeCode: report.type,
    reason: report.reason,
    target: report.targetId,
    targetPreview: report.target?.content || '',
    targetExists: report.target?.exists ?? false,
    targetStatus: report.target?.status || '',
    offender: report.target?.ownerName || '',
    reporter:
      reporter && typeof reporter === 'object'
        ? reporter.name || reporter.username
        : 'Người dùng đã xóa',
    status: REPORT_STATUS[report.status] || report.status,
    statusCode: report.status,
    action: REPORT_ACTION[report.actionTaken] || '',
    actionCode: report.actionTaken || 'NONE',
    note: report.resolutionNote || '',
    resolvedBy: report.resolvedBy?.name || '',
    resolvedAt: formatDateTime(report.resolvedAt),
    date: formatDateTime(report.createdAt),
  };
};

export const mapLog = log => ({
  id: log.id,
  admin: log.adminName,
  action: log.action,
  target: log.target,
  targetType: log.targetType || 'SYSTEM',
  detail: log.detail,
  time: formatDateTime(log.createdAt),
});

export const mapBroadcast = item => ({
  id: item.id,
  title: item.title,
  content: item.content,
  type: item.type === 'WARNING' ? 'Cảnh báo' : 'Hệ thống',
  audience:
    item.audience === 'USER'
      ? `@${item.targetUser}`
      : BROADCAST_AUDIENCE[item.audience] || item.audience,
  recipients: item.recipientsCount,
  read: item.readCount ?? 0,
  admin: item.adminName,
  time: formatDateTime(item.createdAt),
});
