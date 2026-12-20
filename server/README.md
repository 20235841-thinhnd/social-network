# 🌐 Circlo Backend API - Module 1

Hệ thống Backend API cho mạng xã hội Circlo (Module 1: Core Architecture, Authentication, User Management & Admin Portal), được xây dựng trên nền tảng **Next.js (App Router)** và **MongoDB Atlas**.

---

## 🚀 Công Nghệ Sử Dụng

- **Framework**: Next.js 15 (App Router - RESTful API handlers)
- **Database**: MongoDB Atlas (`circlo_db`) qua Mongoose ODM
- **Bảo mật**: JWT (JSON Web Token) & bcryptjs
- **API Documentation**: Swagger / OpenAPI 3.0 UI trực quan

---

## 📁 Cấu Trúc Thư Mục

```text
server/
├── scripts/
│   └── seed.js                  # Script khởi tạo tài khoản mẫu và dữ liệu ban đầu
├── src/
│   ├── config/
│   │   ├── db.ts                # Kết nối MongoDB Atlas (có connection pooling/cache)
│   │   └── swagger.ts           # Đặc tả OpenAPI 3.0 chuẩn cho 17 APIs Module 1
│   ├── models/
│   │   ├── User.ts              # Schema người dùng, băm mật khẩu, phân quyền
│   │   ├── Report.ts            # Schema báo cáo vi phạm
│   │   └── ActivityLog.ts       # Schema nhật ký hoạt động của Admin
│   ├── middlewares/
│   │   └── auth.ts              # Xác thực JWT, requireAuth, requireAdmin
│   └── app/
│       ├── page.tsx             # Trang chủ Server
│       ├── docs/page.tsx        # Giao diện Swagger UI tương tác
│       └── api/
│           ├── doc/route.ts     # Trả về OpenAPI JSON
│           ├── auth/            # 6 APIs: register, login, me, logout, change-password, forgot-password
│           ├── users/           # 3 APIs: me, search, [id]
│           └── admin/           # 8 APIs: stats, users, status, role, reports, logs, broadcast
├── .env.local                   # Cấu hình MONGODB_URI, JWT_SECRET, PORT
├── package.json
└── tsconfig.json
```

---

## ⚙️ Hướng Dẫn Khởi Chạy

### 1️⃣ Cài đặt thư viện
```bash
cd server
npm ci --legacy-peer-deps
```

### 2️⃣ Cấu hình và tạo dữ liệu mẫu

Tạo `server/.env.local` từ `.env.example` và điền `MONGODB_URI` và `JWT_SECRET`. BE 2 dùng transaction để giữ bộ đếm và dữ liệu tương tác nhất quán, vì vậy MongoDB cần chạy ở chế độ replica set hoặc qua Atlas.
Tạo sẵn tài khoản Admin (`admin@circlo.vn` / `admin123`) và User (`user@circlo.vn` / `user123`):
```bash
node --env-file=.env.local scripts/seed.js
```

### 3️⃣ Khởi chạy Server
```bash
npm run dev
```
* **Trang chủ Backend**: `http://localhost:5000`
* **Giao diện Swagger API Docs**: `http://localhost:5000/docs`
* **OpenAPI Raw JSON**: `http://localhost:5000/api/doc`

Để chạy nhiều bản sao backend với Nginx, Redis và MongoDB riêng, dùng [Docker Compose ở thư mục gốc](../README.md#cách-2-cân-bằng-tải-bằng-docker-compose).
Xem [cấu hình và kiểm thử tải](../infra/README.md). Chế độ cụm yêu cầu Redis hoạt động để chia sẻ trạng thái giữa các bản sao.

## Cảnh báo AI cho bài viết và bình luận

Khi người dùng đăng hoặc sửa văn bản của bài viết, bình luận hay phản hồi, backend tự
tính `aiFlagged` và lưu cùng nội dung. Kết quả chỉ hiển thị trong trang quản trị.
Cảnh báo không thay đổi quyền riêng tư, trạng thái hiển thị hay số lượt báo cáo.
Các nội dung cũ chưa sửa và nội dung ảnh, video, tin nhắn không được quét.

1. Đăng nhập tài khoản người dùng trên cụm demo và tạo bài viết thử với nội dung
   “Mày đúng là đồ ngu!”. Có thể chọn **Private** để giới hạn người xem.
2. Dùng tài khoản Admin, mở **Bài viết** hoặc **Bình luận**, chọn **Chỉ hiện cảnh báo AI**.
   Mở dòng có nhãn **Cảnh báo AI** để đọc ngữ cảnh trước khi quyết định có ẩn hay không.
3. Sửa bài bằng tài khoản tác giả thành “Mình không đồng ý với bạn.” rồi tải lại
   danh sách Admin. Bài viết sẽ rời danh sách cảnh báo.

Hai API `GET /api/admin/posts` và `GET /api/admin/comments` nhận `aiFlagged=true`.
Bộ lọc này dùng được cùng `q`, `status` và phân trang. Bỏ tham số để xem tất cả.

[Bộ phân loại](src/services/toxicity/classifier.ts) dùng hồi quy logistic với các từ và
cặp từ liền nhau, học từ [300 câu mẫu gắn nhãn thủ công](src/services/toxicity/samples.ts)
và các biến thể không dấu khi nạp mô-đun. Mô hình chạy cục bộ, không dùng API key,
không gửi văn bản ra ngoài và không học từ bài đăng của người dùng. Đây là mô hình
thử nghiệm chủ yếu cho tiếng Việt, có thể bỏ sót tiếng lóng, hiểu nhầm trích dẫn hay
câu đùa. Chưa đo độ chính xác trên dữ liệu thực tế.

Chạy kiểm thử từ thư mục gốc `social-network`.

```sh
cd server
node --import tsx --test tests/toxicity.test.ts
cd ..
npm --prefix frontend run test:errors -- toxicity.spec.ts
```

Kiểm thử API bằng `node tests/toxicity.mjs` chỉ trên cụm Docker thử nghiệm đã seed.
Lệnh dùng tài khoản demo, tạo một bài riêng tư và bình luận rồi xóa bài cùng bình luận.
Thông báo tương tác và thời điểm đăng nhập có thể còn trong dữ liệu thử.

## Deploy backend trên Render

Tạo **Web Service** với runtime **Node** và cấu hình như sau.

| Thiết lập | Giá trị |
| --- | --- |
| Root Directory | `server` |
| Build Command | `npm install --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/` |

Trong **Environment**, đặt `NODE_ENV` thành `production`. Server lắng nghe trên `0.0.0.0` và dùng `PORT` do Render cấp. Điền `MONGODB_URI`, `JWT_SECRET` và `FRONTEND_URL` của môi trường deploy. `npm start` chạy cả Next.js và Socket.io từ bản build production. Lệnh cài đặt giữ `tsx` và TypeScript để phục vụ build và khởi động server.

Nếu Render trả `502 Bad Gateway`, xem **Logs** của backend để xác nhận Render chạy `npm start` và server ghi `production` cùng địa chỉ `0.0.0.0:<port>`. Dòng `Compiling / ...` xuất hiện khi server chạy ở chế độ development. Mở `/api/doc` để kiểm tra backend có phản hồi HTTP `200` trước khi thử lại API đăng nhập.

Nếu thấy `non-standard NODE_ENV` rồi lỗi `<Html>` khi prerender `/404` hoặc `/500`, hãy kiểm tra giá trị `NODE_ENV` trên Render. `NODE_ENV=development` có thể làm `next build` lỗi khi tạo trang lỗi mặc định. Script `npm run build` bỏ giá trị `NODE_ENV` kế thừa để Next.js chọn chế độ build phù hợp. Cấu hình `outputFileTracingRoot` trong `next.config.mjs` giới hạn vùng dò tệp của backend trong `server/`.

---

## 🔑 Tài Khoản Demo

| Vai trò | Email | Mật khẩu | Phân quyền |
|---|---|---|---|
| Admin | `admin@circlo.vn` | `admin123` | Toàn quyền Admin Portal |
| User | `user@circlo.vn` | `user123` | Người dùng tiêu chuẩn |
| User | `noah@example.com` | `user123` | Người dùng tiêu chuẩn |

---

## 📘 Danh Sách API Endpoints (Module 1)

### Authentication
* `POST /api/auth/register` - Đăng ký tài khoản mới
* `POST /api/auth/login` - Đăng nhập, nhận JWT token
* `GET  /api/auth/me` - Lấy thông tin user hiện tại qua Bearer token
* `POST /api/auth/logout` - Đăng xuất
* `POST /api/auth/change-password` - Đổi mật khẩu
* `POST /api/auth/forgot-password` - Yêu cầu đặt lại mật khẩu

### Users & Profile
* `PATCH /api/users/me` - Cập nhật thông tin cá nhân (name, bio, avatar, cover)
* `GET   /api/users/search?q={keyword}` - Tìm kiếm người dùng
* `GET   /api/users/:id` - Lấy thông tin chi tiết người dùng

### Admin Portal (Yêu cầu quyền Admin)
* `GET   /api/admin/stats` - Thống kê KPI tổng quan (users, posts, reports,...)
* `GET   /api/admin/users` - Danh sách người dùng (phân trang, lọc status, role)
* `PATCH /api/admin/users/:id/status` - Khóa / Mở khóa / Cảnh báo tài khoản
* `PATCH /api/admin/users/:id/role` - Phân quyền Admin / User
* `GET   /api/admin/reports` - Danh sách báo cáo vi phạm
* `PATCH /api/admin/reports/:id` - Duyệt / Xử lý báo cáo vi phạm
* `GET   /api/admin/logs` - Xem lịch sử nhật ký kiểm duyệt (Activity Logs)
* `POST  /api/admin/notifications/broadcast` - Phát thông báo hệ thống toàn sàn

## BE 2 — Bài viết, tương tác và media

Swagger chung tại `/docs` trình bày JWT Bearer, request body và response của các API sau. Đăng nhập qua `/api/auth/login`, sau đó dùng nút **Authorize** với giá trị `token` trong phản hồi.

| Nhóm | API |
| --- | --- |
| Posts | `POST /api/posts`, `GET/PATCH/DELETE /api/posts/{id}` |
| Feed và hồ sơ | `GET /api/posts/feed?page=1&limit=3`, `GET /api/users/{id}/posts` |
| Likes | `POST /api/posts/{id}/like`, `POST /api/comments/{id}/like` |
| Comments | `GET/POST /api/posts/{id}/comments`, `PATCH/DELETE /api/comments/{id}` |
| Media | `POST /api/media/upload` |

Feed gồm bài của chính mình và bài xem được từ những người đang theo dõi. `FRIENDS` nghĩa là theo dõi lẫn nhau, `PRIVATE` chỉ tác giả xem được, và `HIDDEN` được loại khỏi API người dùng. Tích hợp BE 3 đọc `follows` với `followerId` và `followingId` dạng ObjectId. Các sự kiện `POST_LIKE`, `POST_COMMENT` và `COMMENT_REPLY` được ghi vào `notifications` với `recipientId`, `actorId`, `type`, `title`, `content`, `targetUrl`, `read` và `createdAt` trong cùng transaction.

Điền ba biến `CLOUDINARY_*` trong `.env.local` để bật upload. Gửi multipart với `file` và `purpose`. Dùng `mediaId` trong `POST /api/posts` khi `purpose=POST`, hoặc dùng `secure_url` trong `PATCH /api/users/me` ở trường `avatar` hay `cover`. Ảnh JPEG, PNG, WebP, GIF có giới hạn 5 MiB. Video MP4 và WebM có giới hạn 25 MiB và dành cho bài viết. URL có chữ ký của media bài viết có hiệu lực 5 phút. Nền tảng triển khai cần cho phép request multipart cỡ tương ứng.

Để FE gọi backend, đặt `VITE_USE_MOCK_API=false` và `VITE_API_BASE_URL=http://localhost:5000/api` trong `frontend/.env.local`. Các màn hình phụ thuộc API follow, chat, notifications hoặc báo cáo cần backend tương ứng để chạy đầy đủ.

## BE 3 — Social Graph, Notifications, Direct Messaging & Realtime Gateway (Socket.io + Redis)

Server khởi chạy bằng custom HTTP server (`server.ts`) gắn cả **Next.js App Router** và **Socket.io Gateway** trên cùng cổng `PORT` (mặc định `5000`, path `/socket.io`). Nếu điền `REDIS_URL` trong `.env.local`, hệ thống tự động kích hoạt `@socket.io/redis-adapter`, lưu trạng thái Online Presence và JWT Logout Blacklist trên Redis (nếu không cấu hình hoặc Redis chưa chạy sẽ tự động fallback sang bộ nhớ in-memory).

| Nhóm | REST API |
| --- | --- |
| Social Graph (Follows) | `POST /api/users/{id}/follow`, `GET /api/users/{id}/followers`, `GET /api/users/{id}/following` |
| Notifications | `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all` |
| Direct Messaging | `GET/POST /api/conversations`, `GET/POST /api/conversations/{id}/messages` |
| Realtime Presence | `GET /api/presence?userIds=id1,id2` |

### Socket.io Gateway (`ws://localhost:5000/socket.io`)

- **Xác thực JWT**: truyền token qua `auth: { token }`, header `Authorization: Bearer <token>` hoặc query `?token=...`.
- **Rooms**: `user_{userId}` (thông báo cá nhân & tin nhắn mới), `conversation_{conversationId}` (phòng chat).
- **Client → Server events**: `conversation:join`, `conversation:leave`, `message:send`, `message:read`, `user:typing` (`typing:start`, `typing:stop`), `presence:check`.
- **Server → Client events**: `message:new`, `message:received`, `message:read`, `notification:new`, `user:typing`, `user:status`, `user:online`, `user:offline`, `presence:online_users`.
