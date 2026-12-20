import { Bell, FileText, Flag, MessageSquare, ScrollText } from 'lucide-react';

// Dữ liệu hiển thị trong DetailModal cho từng loại bản ghi (nhãn tiếng Việt, bỏ trường kỹ thuật).

export const shortId = id => (id ? `#${String(id).slice(-6)}` : '');
const isObjectId = value => /^[a-f\d]{24}$/i.test(String(value));

const TARGET_TYPE = {
  USER: 'Tài khoản',
  POST: 'Bài viết',
  COMMENT: 'Bình luận',
  REPORT: 'Báo cáo',
  SYSTEM: 'Hệ thống',
};

/** Đối tượng của nhật ký: loại + mã rút gọn (thay cho ObjectId dài). */
export const logTarget = log => ({
  type: TARGET_TYPE[log.targetType] || 'Hệ thống',
  value: isObjectId(log.target) ? shortId(log.target) : log.target,
});

export const userDetail = user => ({
  title: 'Chi tiết người dùng',
  avatar: user.avatar,
  heading: user.name,
  subheading: `@${user.username} · ${user.email}`,
  badges: [user.status, user.role],
  body: user.statusReason || '',
  bodyLabel: user.statusCode === 'LOCKED' ? 'Lý do khóa' : 'Lý do cảnh báo',
  fields: [
    ['Vai trò', user.role],
    ['Trạng thái', user.status],
    ['Ngày tham gia', user.joined],
    ['Đăng nhập cuối', user.lastLogin],
    ['Bài viết', user.posts],
    ['Người theo dõi', user.followers],
    ['Đang theo dõi', user.following],
    ['Mã tài khoản', user.id],
  ],
});

const aiWarning = 'Có thể có lời xúc phạm hoặc đe dọa. Hãy xem ngữ cảnh trước khi xử lý.';

export const postDetail = post => ({
  title: 'Chi tiết bài viết',
  avatar: <FileText />,
  heading: post.author,
  subheading: `Đăng lúc ${post.date} · ${post.privacy}`,
  badges: [post.status],
  body: post.content,
  bodyLabel: 'Nội dung bài viết',
  image: post.image,
  fields: [
    ['Cảnh báo AI', post.aiFlagged ? aiWarning : null],
    ['Lượt thích', post.likes],
    ['Bình luận', post.comments],
    ['Số báo cáo', post.reports],
    ['Quyền riêng tư', post.privacy],
    ['Lý do kiểm duyệt', post.moderationReason],
    ['Kiểm duyệt bởi', post.moderatedBy],
    ['Mã bài viết', post.id],
  ],
});

export const commentDetail = comment => ({
  title: 'Chi tiết bình luận',
  avatar: <MessageSquare />,
  heading: comment.author,
  subheading: `${comment.kind} lúc ${comment.date}`,
  badges: [comment.status],
  body: comment.content,
  bodyLabel: 'Nội dung bình luận',
  fields: [
    ['Cảnh báo AI', comment.aiFlagged ? aiWarning : null],
    ['Thuộc bài viết', comment.post],
    ['Loại', comment.kind],
    ['Lượt thích', comment.likes],
    ['Lý do kiểm duyệt', comment.moderationReason],
    ['Kiểm duyệt bởi', comment.moderatedBy],
    ['Mã bình luận', comment.id],
  ],
});

export const reportDetail = report => ({
  title: 'Chi tiết báo cáo vi phạm',
  avatar: <Flag />,
  heading: report.reason,
  subheading: `Báo cáo ${shortId(report.id)} · ${report.date}`,
  badges: [report.type, report.status],
  body: report.targetPreview,
  bodyLabel: `Nội dung bị báo cáo (${report.type.toLowerCase()})`,
  fields: [
    ['Người vi phạm', report.offender],
    ['Người báo cáo', report.reporter],
    ['Thời gian báo cáo', report.date],
    ['Trạng thái nội dung', report.targetExists ? '' : 'Đã bị xóa / không tồn tại'],
    ['Biện pháp đã áp dụng', report.actionCode !== 'NONE' ? report.action : ''],
    ['Ghi chú xử lý', report.note],
    ['Xử lý bởi', report.resolvedBy],
    ['Xử lý lúc', report.resolvedAt],
    ['Mã đối tượng', report.target],
  ],
});

export const logDetail = log => {
  const target = logTarget(log);
  return {
    title: 'Chi tiết nhật ký hoạt động',
    avatar: <ScrollText />,
    heading: log.action,
    subheading: `${log.admin} · ${log.time}`,
    badges: [target.type],
    body: log.detail,
    bodyLabel: 'Chi tiết thao tác',
    fields: [
      ['Quản trị viên', log.admin],
      ['Thời gian', log.time],
      ['Loại đối tượng', target.type],
      ['Đối tượng', log.target],
      ['Mã nhật ký', log.id],
    ],
  };
};

export const broadcastDetail = item => ({
  title: 'Chi tiết thông báo',
  avatar: <Bell />,
  heading: item.title,
  subheading: `Gửi bởi ${item.admin} · ${item.time}`,
  badges: [item.type],
  body: item.content,
  bodyLabel: 'Nội dung thông báo',
  fields: [
    ['Đối tượng nhận', item.audience],
    ['Số người nhận', item.recipients],
    ['Đã đọc', `${item.read}/${item.recipients}`],
    ['Loại', item.type],
  ],
});
