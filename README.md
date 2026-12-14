# 🌐 Social Media Application (MERN Stack)

Một nền tảng mạng xã hội hiện đại được xây dựng dựa trên kiến trúc **MERN Stack** (MongoDB, Express.js, React, Node.js), kết hợp với **Redis** để hỗ trợ Caching / Real-time messaging và **Docker** để đóng gói môi trường phát triển & triển khai.

Frontend nằm trong `frontend/`, gồm cả giao diện User và Admin. Xem [hướng dẫn frontend](frontend/README.md). Backend BE 1 và BE 2 dùng Next.js App Router trong `server/`. Xem [hướng dẫn backend và Swagger](server/README.md) để cấu hình và chạy API. Các phần kiến trúc Express, Redis và Docker bên dưới mô tả kế hoạch ban đầu.

---

## 🔑 Tài Khoản Demo

Tạo bằng `node --env-file=.env.local scripts/seed.js` và `npm run seed:admin` trong `server/`. Đăng nhập tại `http://localhost:5173/login`.

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | `admin@circlo.vn` | `admin123` |
| Người dùng | `user@circlo.vn` | `user123` |
| Người dùng | `linhtran@example.com` | `user123` |

---

## 🚀 Công Nghệ Sử Dụng

### **Frontend**
- **React.js**: Thư viện UI chính.
- **Redux Toolkit / React Query**: Quản lý state toàn cục và caching dữ liệu API.
- **Tailwind CSS / Material UI / Ant Design**: Thiết kế giao diện (UI Framework).
- **Axios**: Quản lý và gửi HTTP requests.
- **Socket.io-client**: Kết nối Real-time (Chat, thông báo).

### **Backend**
- **Node.js & Express.js**: Xây dựng RESTful API & Server-side logic.
- **MongoDB & Mongoose**: Cơ sở dữ liệu NoSQL & ODM.
- **Redis**: Caching dữ liệu, Pub/Sub cho tính năng real-time, xử lý Session/Token.
- **Socket.io**: Xử lý giao tiếp thời gian thực (Real-time Communication).
- **JSON Web Token (JWT) & bcrypt**: Xác thực và bảo mật người dùng.

### **DevOps & Containerization**
- **Docker & Docker Compose**: Đóng gói môi trường ứng dụng (Node App, Redis, MongoDB).

---

## 📁 Cấu Trúc Cây Thư Mục Dự Án

Dự án được tổ chức theo cấu trúc **Monorepo / Multi-folder** giúp quản lý luồng code giữa Frontend và Backend dễ dàng:

```text
social-media-app/
├── client/                     # Frontend (React App)
│   ├── public/
│   ├── src/
│   │   ├── assets/             # Hình ảnh, icons, font
│   │   ├── components/         # Các Component tái sử dụng (Navbar, Card, Button,...)
│   │   ├── context/            # React Context (Auth, Theme,...)
│   │   ├── hooks/              # Custom React Hooks
│   │   ├── pages/              # Các trang chính (Home, Profile, Chat, Login,...)
│   │   ├── redux/              # Redux slices & store (nếu dùng Redux)
│   │   ├── services/           # Định nghĩa các hàm gọi API (Axios instances)
│   │   ├── utils/              # Helper functions, constants
│   │   ├── App.jsx             # Main Component
│   │   └── main.jsx            # Entry point của React
│   ├── .env.example            # Biến môi trường mẫu cho Frontend
│   ├── package.json
│   └── vite.config.js          # Cấu hình Vite (hoặc Webpack)
│
├── server/                     # Backend (Node.js / Express)
│   ├── src/
│   │   ├── config/             # Cấu hình DB, Redis, Cloudinary, Socket,...
│   │   ├── controllers/        # Xử lý Logic kinh doanh cho các Routes
│   │   ├── middlewares/        # Middlewares (Auth, Error Handler, Upload,...)
│   │   ├── models/             # Mongoose Schemas (User, Post, Comment, Message,...)
│   │   ├── routes/             # Định nghĩa API Endpoints
│   │   ├── services/           # Xử lý các logic nghiệp vụ phức tạp
│   │   ├── utils/              # Helper functions (JWT generate, Password hash,...)
│   │   └── app.js (hoặc server.js) # Entry point của Backend Server
│   ├── .env.example            # Biến môi trường mẫu cho Backend
│   └── package.json
│
├── docker-compose.yml          # Cấu hình Docker cho Redis, MongoDB, Server, Client
├── .gitignore
└── README.md
```

---

## 📦 Các Thư Viện Quan Trọng Cần Cài Đặt

### 1. **Client (`/client`)**
```bash
# Cài đặt các thư viện cơ bản
npm install axios react-router-dom @reduxjs/toolkit react-redux lucide-react socket.io-client

# Nếu sử dụng Tailwind CSS
npm install -D tailwindcss postcss autoprefixer
```

### 2. **Server (`/server`)**
```bash
# Cài đặt các dependencies chính
npm install express mongoose dotenv cors bcryptjs jsonwebtoken redis socket.io multer cloudinary

# Cài đặt devDependencies
npm install -D nodemon
```

---

## ⚙️ Hướng Dẫn Khởi Chạy Dự Án

### **Yêu Cầu Môi Trường (Prerequisites)**
- **Node.js**: `v18.x` trở lên.
- **MongoDB**: Đã cài đặt cục bộ hoặc sử dụng **MongoDB Atlas**.
- **Redis**: Đã cài đặt cục bộ hoặc chạy qua Docker.
- **Docker & Docker Compose** (Tùy chọn, dành cho chạy container).

---

### **Cách 1: Khởi Chạy Thủ Công (Development Mode)**

#### 1️⃣ **Cấu hình biến môi trường (`.env`)**

- Tạo file `.env` trong thư mục `server/`:
  ```env
  PORT=5000
  MONGO_URI=mongodb://localhost:27017/social_media_db
  REDIS_URL=redis://localhost:6379
  JWT_SECRET=your_jwt_secret_key_here
  CLIENT_URL=http://localhost:5173
  ```

- Tạo file `.env` trong thư mục `client/`:
  ```env
  VITE_API_BASE_URL=http://localhost:5000/api
  VITE_SOCKET_URL=http://localhost:5000
  ```

#### 2️⃣ **Khởi chạy Backend Server**
```bash
cd server
npm install
npm run dev
# Server sẽ chạy tại: http://localhost:5000
```

#### 3️⃣ **Khởi chạy Frontend Client**
Mở một terminal mới:
```bash
cd client
npm install
npm run dev
# App sẽ chạy tại: http://localhost:5173
```

---

### **Cách 2: Khởi Chạy Bằng Docker Compose (Khuyên Dùng)**

Nếu bạn muốn chạy toàn bộ ứng dụng bao gồm **Redis**, **MongoDB**, **Backend** và **Frontend** trong môi trường Container:

1. Đảm bảo **Docker Desktop** đã được khởi chạy.
2. Tại thư mục gốc của dự án (`social-media-app/`), chạy lệnh:
   ```bash
   docker-compose up --build
   ```
3. Truy cập ứng dụng:
   - **Frontend**: `http://localhost:5173` (hoặc port bạn cấu hình)
   - **Backend API**: `http://localhost:5000`

---

## 🛠️ Tính Năng Dự Kiến phát triển
- [ ] **Xác thực người dùng**: Đăng ký, đăng nhập, JWT authentication, đổi mật khẩu.
- [ ] **Quản lý Bài viết**: Tạo, sửa, xóa bài viết, upload ảnh/video.
- [ ] **Tương tác**: Like, Comment, Share bài viết.
- [ ] **Kết nối**: Theo dõi (Follow/Unfollow), kết bạn.
- [ ] **Real-time Chat**: Trò chuyện trực tiếp cá nhân/nhóm với Socket.io.
- [ ] **Thông báo Real-time**: Nhận thông báo khi có thông tin mới (Like, Comment, Follow).
- [ ] **Caching với Redis**: Tối ưu tốc độ tải Feeds và lưu trữ thông tin User Session.
