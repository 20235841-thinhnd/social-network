import { contentPaths, contentSchemas } from './swaggerContent';
import { adminPaths } from './swaggerAdmin';

export const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Circlo Social Network - API Documentation (Modules 1 & 2)',
    version: '1.0.0',
    description: 'API for authentication, users, admin, posts, feed, interactions and media.',
    contact: {
      name: 'Circlo Development Team (Backend Dev 1)',
      email: 'lhvinh2003@circlo.vn',
    },
  },
  servers: [
    {
      url: '/',
      description: 'Current server',
    },
    {
      url: 'http://localhost:5000',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Nhập JWT token theo định dạng: Bearer {token}',
      },
    },
    schemas: {
      ...contentSchemas,
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', example: '67469a473...' },
          name: { type: 'string', example: 'Noah Walker' },
          username: { type: 'string', example: 'noah' },
          email: { type: 'string', example: 'noah@example.com' },
          role: { type: 'string', enum: ['USER', 'ADMIN'], example: 'USER' },
          status: { type: 'string', enum: ['ACTIVE', 'WARNING', 'LOCKED'], example: 'ACTIVE' },
          bio: { type: 'string', example: 'Web developer & photography enthusiast' },
          avatar: { type: 'string', example: 'https://images.unsplash.com/...' },
          cover: { type: 'string', example: 'https://images.unsplash.com/...' },
          followersCount: { type: 'integer', example: 12 },
          followingCount: { type: 'integer', example: 8 },
          postsCount: { type: 'integer', example: 5 },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsIn...' },
          user: { $ref: '#/components/schemas/User' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          message: { type: 'string', example: 'Thông báo lỗi chi tiết' },
        },
      },
      AdminStats: {
        type: 'object',
        properties: {
          usersCount: { type: 'integer', example: 120 },
          postsCount: { type: 'integer', example: 450 },
          commentsCount: { type: 'integer', example: 1200 },
          likesCount: { type: 'integer', example: 3400 },
          pendingReportsCount: { type: 'integer', example: 4 },
          lockedUsersCount: { type: 'integer', example: 2 },
          growth: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                day: { type: 'string', example: 'T2' },
                users: { type: 'integer', example: 24 },
                posts: { type: 'integer', example: 110 },
              },
            },
          },
        },
      },
    },
  },
  security: [
    {
      BearerAuth: [],
    },
  ],
  paths: {
    ...contentPaths,
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Đăng ký tài khoản người dùng mới',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'username', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Nguyễn Văn A' },
                  username: { type: 'string', example: 'nguyenvana' },
                  email: { type: 'string', format: 'email', example: 'vana@circlo.vn' },
                  password: { type: 'string', format: 'password', example: 'password123' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Đăng ký thành công',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } },
          },
          400: {
            description: 'Dữ liệu không hợp lệ hoặc email/username đã tồn tại',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Đăng nhập vào hệ thống',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'user@circlo.vn' },
                  password: { type: 'string', example: 'user123' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Đăng nhập thành công',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } },
          },
          401: {
            description: 'Sai thông tin đăng nhập hoặc tài khoản bị khóa',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
          },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Lấy thông tin tài khoản hiện tại qua JWT token',
        responses: {
          200: {
            description: 'Lấy thông tin thành công',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } },
          },
          401: { description: 'Chưa đăng nhập hoặc token không hợp lệ' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Đăng xuất khỏi hệ thống',
        responses: {
          200: {
            description: 'Đăng xuất thành công',
            content: { 'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean', example: true } } } } },
          },
        },
      },
    },
    '/api/auth/change-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Đổi mật khẩu tài khoản hiện tại',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string', example: 'user123' },
                  newPassword: { type: 'string', example: 'newpassword123' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Đổi mật khẩu thành công' },
          400: { description: 'Mật khẩu hiện tại không đúng' },
        },
      },
    },
    '/api/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Yêu cầu đặt lại mật khẩu',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', example: 'user@circlo.vn' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Đã gửi hướng dẫn đặt lại mật khẩu' },
        },
      },
    },
    '/api/users/me': {
      patch: {
        tags: ['Users & Profile'],
        summary: 'Cập nhật thông tin cá nhân',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'Noah Walker Updated' },
                  bio: { type: 'string', example: 'Updated bio information' },
                  avatar: { type: 'string', example: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb' },
                  cover: { type: 'string', example: 'https://images.unsplash.com/photo-1707343843437-caacff5cfa74' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Cập nhật thành công',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } },
          },
        },
      },
    },
    '/api/users/search': {
      get: {
        tags: ['Users & Profile'],
        summary: 'Tìm kiếm người dùng theo tên hoặc username',
        parameters: [
          {
            name: 'q',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Từ khóa tìm kiếm (tên hoặc username)',
          },
        ],
        responses: {
          200: {
            description: 'Danh sách kết quả tìm kiếm',
            content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/User' } } } },
          },
        },
      },
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users & Profile'],
        summary: 'Lấy thông tin chi tiết người dùng theo ID',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'User ID',
          },
        ],
        responses: {
          200: {
            description: 'Tìm thấy người dùng',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } },
          },
          404: { description: 'Không tìm thấy người dùng' },
        },
      },
    },
    '/api/admin/stats': {
      get: {
        tags: ['Admin Portal'],
        summary: 'Lấy thống kê số liệu KPI tổng quan cho Dashboard Admin',
        responses: {
          200: {
            description: 'Thống kê thành công',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AdminStats' } } },
          },
          403: { description: 'Không có quyền Admin' },
        },
      },
    },
    '/api/admin/users': {
      get: {
        tags: ['Admin Portal'],
        summary: 'Lấy danh sách người dùng cho Admin (lọc, phân trang, tìm kiếm)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['ALL', 'ACTIVE', 'WARNING', 'LOCKED'] } },
          { name: 'role', in: 'query', schema: { type: 'string', enum: ['ALL', 'USER', 'ADMIN'] } },
        ],
        responses: {
          200: {
            description: 'Danh sách người dùng',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    users: { type: 'array', items: { $ref: '#/components/schemas/User' } },
                    total: { type: 'integer' },
                    page: { type: 'integer' },
                    pages: { type: 'integer' },
                  },
                },
              },
            },
          },
          403: { description: 'Không có quyền Admin' },
        },
      },
    },
    '/api/admin/users/{id}/status': {
      patch: {
        tags: ['Admin Portal'],
        summary: 'Khóa / Mở khóa / Cảnh báo tài khoản',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['ACTIVE', 'WARNING', 'LOCKED'], example: 'LOCKED' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Cập nhật trạng thái thành công' },
          403: { description: 'Không có quyền Admin' },
        },
      },
    },
    '/api/admin/users/{id}/role': {
      patch: {
        tags: ['Admin Portal'],
        summary: 'Phân quyền ADMIN hoặc USER cho tài khoản',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['role'],
                properties: {
                  role: { type: 'string', enum: ['USER', 'ADMIN'], example: 'ADMIN' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Phân quyền thành công' },
          403: { description: 'Không có quyền Admin' },
        },
      },
    },
    '/api/admin/reports': {
      get: {
        tags: ['Admin Portal'],
        summary: 'Lấy danh sách các báo cáo vi phạm',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['ALL', 'PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED'] } },
        ],
        responses: { 200: { description: 'Danh sách báo cáo' } },
      },
      post: {
        tags: ['Reports & Safety'],
        summary: 'Người dùng gửi báo cáo vi phạm mới',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['targetId', 'type', 'reason'],
                properties: {
                  targetId: { type: 'string', example: 'POST-101' },
                  type: { type: 'string', enum: ['POST', 'COMMENT', 'USER', 'MESSAGE'], example: 'POST' },
                  reason: { type: 'string', example: 'Nội dung phản cảm hoặc spam' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Báo cáo đã được ghi nhận' } },
      },
    },
    '/api/admin/reports/{id}': {
      patch: {
        tags: ['Admin Portal'],
        summary: 'Xử lý báo cáo vi phạm (RESOLVED, REJECTED, IN_REVIEW)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['IN_REVIEW', 'RESOLVED', 'REJECTED'], example: 'RESOLVED' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Cập nhật trạng thái báo cáo thành công' } },
      },
    },
    '/api/admin/logs': {
      get: {
        tags: ['Admin Portal'],
        summary: 'Lấy danh sách nhật ký kiểm duyệt (Activity Logs) của Admin',
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
        ],
        responses: { 200: { description: 'Danh sách nhật ký hoạt động' } },
      },
    },
    '/api/admin/notifications/broadcast': {
      post: {
        tags: ['Admin Portal'],
        summary: 'Phát thông báo hệ thống toàn sàn',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'content'],
                properties: {
                  title: { type: 'string', example: 'Thông báo nâng cấp hệ thống' },
                  content: { type: 'string', example: 'Circlo sẽ bảo trì định kỳ lúc 02:00 sáng mai.' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Đã phát thông báo thành công' } },
      },
    },
    '/api/users/{id}/follow': {
      post: {
        tags: ['Social Connections (Follows)'],
        summary: 'Toggle theo dõi / hủy theo dõi người dùng',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Thay đổi trạng thái theo dõi thành công' } },
      },
    },
    '/api/users/{id}/followers': {
      get: {
        tags: ['Social Connections (Follows)'],
        summary: 'Lấy danh sách người theo dõi người dùng này',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Danh sách người theo dõi' } },
      },
    },
    '/api/users/{id}/following': {
      get: {
        tags: ['Social Connections (Follows)'],
        summary: 'Lấy danh sách người mà người dùng này đang theo dõi',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Danh sách đang theo dõi' } },
      },
    },
    '/api/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Lấy danh sách thông báo của người dùng hiện tại',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Danh sách thông báo' } },
      },
    },
    '/api/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        summary: 'Lấy số lượng thông báo chưa đọc',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Số lượng thông báo chưa đọc' } },
      },
    },
    '/api/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Đánh dấu một thông báo là đã đọc',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Đã cập nhật trạng thái thông báo' } },
      },
    },
    '/api/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        summary: 'Đánh dấu tất cả thông báo là đã đọc',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Đã cập nhật toàn bộ thông báo' } },
      },
    },
    '/api/conversations': {
      get: {
        tags: ['Direct Messaging'],
        summary: 'Lấy danh sách các cuộc trò chuyện của người dùng',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Danh sách cuộc trò chuyện' } },
      },
      post: {
        tags: ['Direct Messaging'],
        summary: 'Tạo hoặc tìm cuộc trò chuyện 1-1',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['recipientId'],
                properties: { recipientId: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Cuộc trò chuyện' } },
      },
    },
    '/api/conversations/{id}/messages': {
      get: {
        tags: ['Direct Messaging'],
        summary: 'Lấy tin nhắn trong cuộc trò chuyện',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
        ],
        responses: { 200: { description: 'Danh sách tin nhắn' } },
      },
      post: {
        tags: ['Direct Messaging'],
        summary: 'Gửi tin nhắn mới vào cuộc trò chuyện',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: {
                  content: { type: 'string' },
                  image: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Tin nhắn đã gửi' } },
      },
    },
    '/api/presence': {
      get: {
        tags: ['Realtime Presence'],
        summary: 'Kiểm tra trạng thái online/offline của người dùng (Redis Presence)',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'userIds',
            in: 'query',
            description: 'Danh sách userId cách nhau bởi dấu phẩy (bỏ trống để lấy tất cả user đang online)',
            schema: { type: 'string', example: '67469a473...,67469a474...' },
          },
        ],
        responses: { 200: { description: 'Trạng thái online và thời điểm hoạt động gần nhất' } },
      },
    },
    '/api/users/me/settings': {
      get: {
        tags: ['Users & Profile'],
        summary: 'Lấy cài đặt cá nhân (Private profile, Dark mode, Thông báo)',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Cài đặt hiện tại của người dùng' } },
      },
      patch: {
        tags: ['Users & Profile'],
        summary: 'Cập nhật cài đặt cá nhân (Private profile, Dark mode, Thông báo)',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  isPrivate: { type: 'boolean' },
                  darkMode: { type: 'boolean' },
                  emailNotifications: { type: 'boolean' },
                  pushNotifications: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Cài đặt đã được lưu' } },
      },
    },
    '/api/follow-requests': {
      get: {
        tags: ['Social Connections (Follows)'],
        summary: 'Danh sách yêu cầu theo dõi đang chờ duyệt (Private profile)',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Danh sách yêu cầu theo dõi đến' } },
      },
    },
    '/api/follow-requests/{id}/accept': {
      post: {
        tags: ['Social Connections (Follows)'],
        summary: 'Chấp nhận yêu cầu theo dõi',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Đã chấp nhận yêu cầu theo dõi' } },
      },
    },
    '/api/follow-requests/{id}/reject': {
      post: {
        tags: ['Social Connections (Follows)'],
        summary: 'Từ chối yêu cầu theo dõi',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Đã từ chối yêu cầu theo dõi' } },
      },
    },
    ...adminPaths,
  },
};
