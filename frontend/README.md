# Circlo frontend

Frontend chung cho User và Admin. Giao diện quản trị giữ từ nhánh `hang`; giao diện User giữ từ bản Figma Make đã chạy trên nhánh `loi`.

## Chạy dự án

Dùng Node.js 22 trở lên và npm. Từ thư mục gốc repo:

```powershell
cd frontend
npm ci
npm run dev
```

Mở http://localhost:5173/login. Dự án dùng `package-lock.json` của nền `hang`, không cần pnpm. Nếu cổng 5173 đang bận, xem địa chỉ Vite in trong terminal hoặc dừng server cũ.

Tài khoản demo:

| Vai trò   | Email            | Mật khẩu | Sau đăng nhập |
| --------- | ---------------- | -------- | ------------- |
| Admin     | admin@circlo.vn  | admin123 | `/admin`      |
| User      | user@circlo.vn   | user123  | `/`           |
| User khác | noah@example.com | user123  | `/`           |

Mock User tiếp tục chấp nhận email và mật khẩu không trống như prototype cũ; email chưa có trong dữ liệu mở tài khoản User mẫu. Riêng email Admin cần đúng mật khẩu demo. Có thể tạo tài khoản User mới tại `/register`.

## Cấu trúc

```text
src/
├── main.jsx              # Điểm vào Vite của nền hang
├── CircloApp.tsx         # Router chung, AuthProvider và React Query
├── App.jsx               # Ứng dụng Admin hiện có của hang
├── admin/                # Các trang và layout quản trị giữ nguyên
├── styles/               # CSS Admin; app.css khai báo thứ tự cascade
├── shared/               # Component, dữ liệu Admin và tiện ích dùng chung
│   └── auth/roles.ts      # Chuẩn hóa Admin/admin/ADMIN
└── user/
    ├── components/       # PostCard, composer, notification popup, UI
    ├── layouts/          # UserLayout desktop/mobile
    ├── pages/            # Auth, bảng tin, hồ sơ, tìm kiếm, tin nhắn...
    ├── hooks/            # useAuth và các truy vấn dữ liệu User
    ├── services/api/     # API adapter có thể nối backend
    ├── services/mock/    # Dữ liệu và hành vi demo User
    ├── constants/        # Cấu hình API
    ├── types/            # Kiểu dữ liệu User
    └── index.css         # Tailwind chỉ áp dụng trong .user-app
```

`CircloApp.tsx` bọc các màn hình User bằng `.user-app`; Vite thêm phạm vi này vào cả Tailwind Preflight và utility. CSS Admin nằm trong layer `admin` theo đúng thứ tự import cũ. Vì vậy khi chuyển User ↔ Admin trong cùng trang, hai bộ CSS vẫn giữ giao diện riêng.

Admin dùng nguyên `storageService` và dữ liệu `circlo_admin_data` của `hang`. `auth.api.ts` tạo phiên `circlo_session` theo định dạng Admin cũ và lưu token User; đăng xuất xóa cả hai. Các phiên demo có sẵn của `hang` cũng được khôi phục. Mock User vẫn là dữ liệu phía trình duyệt; tài khoản đăng ký và thay đổi hồ sơ được lưu cục bộ, các thao tác bài viết/tin nhắn là demo trong phiên trang hiện tại.

## Backend

Sao chép `.env.example` thành `.env.local` khi cần đổi cấu hình. Mặc định dùng mock và chưa cần backend:

```env
VITE_USE_MOCK_API=true
VITE_API_BASE_URL=http://localhost:5000/api
```

Đặt `VITE_USE_MOCK_API=false` để các API adapter User gọi backend. `VITE_API_URL` của nền `hang` vẫn được chấp nhận nếu không khai báo `VITE_API_BASE_URL`. Giao diện quản trị tiếp tục dùng store demo cũ; việc nối API Admin là công việc riêng. Xác thực thực tế cần được kiểm tra ở backend.

## Kiểm tra

```powershell
npm run typecheck
npm run build
npm run test:e2e
```

E2E kiểm tra khôi phục phiên, phân quyền Admin/User, đăng ký và sửa hồ sơ, bài viết, bình luận, follow, thông báo, tin nhắn, menu Admin và bố cục mobile. Trên Windows công cụ dùng Chrome đã cài; máy khác chạy `npx playwright install chromium` trước. Có thể chọn browser bằng biến `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Server kiểm tra dùng cổng 5175.

## Tích hợp với hang

Nhánh làm lại bắt đầu từ `main` tại `c86bf3b`, có toàn bộ `hang` tại `29d9a37` trong lịch sử. Không xóa hay thay thế các trang Admin để đưa giao diện User vào; các thay đổi dùng chung tập trung ở entrypoint, router, cấu hình Vite và dependency. Khi phát triển tiếp, đặt tính năng User trong `src/user` và Admin trong `src/admin`; phối hợp thay đổi các file dùng chung qua PR.
