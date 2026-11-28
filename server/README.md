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
npm install
```

### 2️⃣ Khởi tạo dữ liệu mẫu (Seed Data)
Tạo sẵn tài khoản Admin (`admin@circlo.vn` / `admin123`) và User (`user@circlo.vn` / `user123`):
```bash
npm run seed
```

### 3️⃣ Khởi chạy Server
```bash
npm run dev
```
* **Trang chủ Backend**: `http://localhost:5000`
* **Giao diện Swagger API Docs**: `http://localhost:5000/docs`
* **OpenAPI Raw JSON**: `http://localhost:5000/api/doc`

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
