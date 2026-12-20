// Đặc tả OpenAPI cho các API Admin bổ sung (kiểm duyệt nội dung, thiết lập, thông báo, báo cáo).
// Được gộp cuối cùng vào swaggerDocument.paths nên ghi đè các mô tả cũ cùng đường dẫn.
const tags = ['Admin Portal'];
const security = [{ BearerAuth: [] }];
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
const paging = [
  { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
  { name: 'q', in: 'query', description: 'Tìm theo nội dung hoặc tên/username tác giả', schema: { type: 'string' } },
  { name: 'status', in: 'query', schema: { type: 'string', enum: ['ALL', 'PUBLISHED', 'REPORTED', 'HIDDEN'] } },
  { name: 'aiFlagged', in: 'query', description: 'Chỉ lấy nội dung AI đề xuất xem xét khi bật', schema: { type: 'boolean', default: false } },
];
const json = (properties: Record<string, unknown>, required: string[] = []) => ({
  required: true,
  content: { 'application/json': { schema: { type: 'object', required, properties } } },
});
const moderationBody = json(
  {
    status: { type: 'string', enum: ['PUBLISHED', 'REPORTED', 'HIDDEN'] },
    reason: { type: 'string', example: 'Nội dung lừa đảo' },
  },
  ['status']
);
const common = { 400: { description: 'Dữ liệu không hợp lệ' }, 403: { description: 'Không có quyền Admin' } };

export const adminPaths = {
  '/api/admin/stats': {
    get: {
      tags,
      security,
      summary: 'Thống kê KPI + tăng trưởng theo ngày (tính từ DB) + phân bổ trạng thái',
      parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', default: 7, minimum: 1, maximum: 90 } }],
      responses: { 200: { description: 'usersCount, postsCount, ..., growth[{date, day, users, posts}], reportsByStatus, reportsByType, postsByStatus, commentsByStatus' }, ...common },
    },
  },
  '/api/admin/users/{id}/status': {
    patch: {
      tags,
      security,
      summary: 'Khóa / cảnh báo / mở khóa tài khoản (lưu lý do, gửi thông báo khi cảnh báo)',
      parameters: [idParam],
      requestBody: json(
        { status: { type: 'string', enum: ['ACTIVE', 'WARNING', 'LOCKED'] }, reason: { type: 'string' } },
        ['status']
      ),
      responses: { 200: { description: 'Cập nhật thành công' }, ...common, 404: { description: 'Không tìm thấy' } },
    },
  },
  '/api/admin/posts': {
    get: { tags, security, summary: 'Danh sách bài viết để kiểm duyệt', parameters: paging, responses: { 200: { description: '{ items, total, page, pages }' }, ...common } },
  },
  '/api/admin/posts/{id}/status': {
    patch: {
      tags,
      security,
      summary: 'Ẩn / khôi phục / đánh dấu bài viết (ẩn sẽ đóng các báo cáo liên quan và cảnh báo tác giả)',
      parameters: [idParam],
      requestBody: moderationBody,
      responses: { 200: { description: 'Cập nhật thành công' }, ...common, 404: { description: 'Không tìm thấy' } },
    },
  },
  '/api/admin/comments': {
    get: { tags, security, summary: 'Danh sách bình luận để kiểm duyệt', parameters: paging, responses: { 200: { description: '{ items, total, page, pages }' }, ...common } },
  },
  '/api/admin/comments/{id}/status': {
    patch: {
      tags,
      security,
      summary: 'Ẩn / khôi phục / đánh dấu bình luận',
      parameters: [idParam],
      requestBody: moderationBody,
      responses: { 200: { description: 'Cập nhật thành công' }, ...common, 404: { description: 'Không tìm thấy' } },
    },
  },
  '/api/admin/reports': {
    get: {
      tags,
      security,
      summary: 'Danh sách báo cáo kèm xem trước đối tượng bị báo cáo (target)',
      parameters: [
        { name: 'status', in: 'query', schema: { type: 'string', enum: ['ALL', 'PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED'] } },
        { name: 'type', in: 'query', schema: { type: 'string', enum: ['ALL', 'POST', 'COMMENT', 'USER', 'MESSAGE'] } },
        { name: 'limit', in: 'query', schema: { type: 'integer', default: 200, maximum: 500 } },
      ],
      responses: { 200: { description: 'Mảng báo cáo, mỗi phần tử có target { exists, label, content, status, ownerId, ownerName }' }, ...common },
    },
  },
  '/api/reports': {
    post: {
      tags: ['Reports & Safety'],
      security,
      summary: 'Người dùng gửi báo cáo vi phạm (tăng reportsCount, tự gắn cờ REPORTED khi đạt ngưỡng)',
      requestBody: json(
        {
          type: { type: 'string', enum: ['POST', 'COMMENT', 'USER', 'MESSAGE'] },
          targetId: { type: 'string', description: 'ID đối tượng (USER có thể dùng username)' },
          reason: { type: 'string' },
        },
        ['targetId', 'reason']
      ),
      responses: { 201: { description: 'Đã tạo báo cáo' }, 400: { description: 'Thiếu dữ liệu' }, 409: { description: 'Đã báo cáo và đang chờ xử lý' } },
    },
  },
  '/api/admin/reports/{id}': {
    patch: {
      tags,
      security,
      summary: 'Cập nhật trạng thái báo cáo, ghi chú và áp dụng biện pháp xử lý',
      parameters: [idParam],
      requestBody: json(
        {
          status: { type: 'string', enum: ['PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED'] },
          note: { type: 'string' },
          action: { type: 'string', enum: ['NONE', 'HIDE_CONTENT', 'WARN_USER', 'LOCK_USER'], description: 'Chỉ dùng khi status = RESOLVED' },
        },
        ['status']
      ),
      responses: { 200: { description: 'Cập nhật thành công' }, ...common, 404: { description: 'Không tìm thấy' } },
    },
  },
  '/api/admin/notifications': {
    get: {
      tags,
      security,
      summary: 'Lịch sử thông báo hệ thống đã phát (kèm số người đã đọc)',
      parameters: paging.slice(0, 2),
      responses: { 200: { description: '{ items, total, page, pages }' }, ...common },
    },
  },
  '/api/admin/notifications/broadcast': {
    post: {
      tags,
      security,
      summary: 'Phát thông báo: tạo Notification cho từng người nhận và lưu lịch sử',
      requestBody: json(
        {
          title: { type: 'string', example: 'Bảo trì hệ thống' },
          content: { type: 'string', example: 'Circlo bảo trì lúc 23:00.' },
          audience: { type: 'string', enum: ['ALL', 'WARNING', 'USER'], default: 'ALL' },
          user: { type: 'string', description: 'username hoặc email khi audience = USER' },
          type: { type: 'string', enum: ['SYSTEM', 'WARNING'], default: 'SYSTEM' },
        },
        ['title', 'content']
      ),
      responses: { 200: { description: 'Đã gửi' }, ...common, 404: { description: 'Không có người nhận phù hợp' } },
    },
  },
  '/api/admin/settings': {
    get: { tags, security, summary: 'Lấy thiết lập quản trị', responses: { 200: { description: 'Thiết lập hiện tại' }, ...common } },
    put: {
      tags,
      security,
      summary: 'Cập nhật thiết lập quản trị (một phần hoặc toàn bộ)',
      requestBody: json({
        requireReportReview: { type: 'boolean' },
        suspiciousActivityAlert: { type: 'boolean' },
        browserNotifications: { type: 'boolean' },
        confirmSensitiveActions: { type: 'boolean' },
        maintenanceMode: { type: 'boolean' },
        autoFlagReportThreshold: { type: 'integer', minimum: 0, maximum: 100 },
      }),
      responses: { 200: { description: 'Đã lưu' }, ...common },
    },
  },
};
