# Circlo frontend

Frontend chung cho User và Admin. Giao diện quản trị giữ từ nhánh `hang`; giao diện User giữ từ bản Figma Make đã chạy trên nhánh `loi`.

## Chạy dự án

Dùng Node.js 22 trở lên và npm. Từ thư mục gốc repo:

```powershell
cd frontend
npm ci
npm run dev
```

Mở http://localhost:5173/login. Frontend mặc định gọi API thật qua `/api`; Vite chuyển các request này đến `http://localhost:5000`. Cần chạy backend ở terminal riêng theo phần Backend bên dưới. Dự án dùng `package-lock.json`, không cần pnpm. Nếu cổng 5173 đang bận, xem địa chỉ Vite in trong terminal hoặc dừng server cũ.

Tài khoản sau khi seed backend (hoặc dùng chế độ mock):

| Vai trò   | Email            | Mật khẩu | Sau đăng nhập |
| --------- | ---------------- | -------- | ------------- |
| Admin     | admin@circlo.vn  | admin123 | `/admin`      |
| User      | user@circlo.vn   | user123  | `/`           |
| User khác | noah@example.com | user123  | `/`           |

Khi bật `VITE_USE_MOCK_API=true`, mock User tiếp tục chấp nhận email và mật khẩu không trống như prototype cũ; email chưa có trong dữ liệu mở tài khoản User mẫu. Riêng email Admin cần đúng mật khẩu demo. Với API thật, đăng nhập chỉ thành công bằng tài khoản đã tạo trong database. Có thể tạo tài khoản User mới tại `/register`.

Với tài khoản User đã đặt lại mật khẩu trong mock, đăng nhập phải dùng đúng mật khẩu mới. Thay đổi này được lưu trong trình duyệt đang dùng; không đổi mật khẩu của tài khoản trên backend.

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

Các trang Admin hiện gọi API qua `adminApi`. `auth.api.ts` vẫn tạo phiên `circlo_session` theo định dạng Admin cũ và lưu JWT; đăng xuất xóa cả hai và gửi `POST /auth/logout`. API trả 401 cho request có JWT của tài khoản hiện tại sẽ kết thúc phiên và đưa về đăng nhập. Token mock cũ không được gửi để khôi phục phiên khi chuyển sang API thật. Các phiên demo cũ chỉ được khôi phục khi bật mock. Dữ liệu mock vẫn nằm ở trình duyệt.

Khi mở một URL được bảo vệ mà chưa đăng nhập, ứng dụng giữ đường dẫn để quay lại sau khi đăng nhập hoặc đăng ký. Chỉ chấp nhận đường dẫn nội bộ và tiếp tục kiểm tra quyền Admin. Nếu khôi phục phiên thất bại do mạng hoặc lỗi server, màn **Reconnect to your circle** giữ token và cho phép thử lại hoặc đăng nhập bằng tài khoản khác. Token chỉ bị xóa khi server từ chối xác thực hoặc người dùng đăng xuất.

## Backend

Sao chép `.env.example` thành `.env.local` khi cần đổi cấu hình. Cấu hình mặc định:

```env
VITE_USE_MOCK_API=false
VITE_API_BASE_URL=/api
```

Chạy backend theo [server/README.md](../server/README.md): cài dependency trong `server`, tạo `server/.env.local` từ `.env.example`, điền `MONGODB_URI`, `JWT_SECRET` và ba biến `CLOUDINARY_*` nếu dùng upload. MongoDB phải là Atlas hoặc replica set để các thao tác bài viết/bình luận dùng transaction. Khởi chạy `npm run dev` trong `server`; Swagger tại `http://localhost:5000/docs`. Máy chưa có cấu hình database hoặc Cloudinary chưa thể kiểm tra các dịch vụ thật này.

Nếu dùng backend đã deploy, đặt `VITE_API_BASE_URL=https://<backend>/api`; backend đó cần cho phép origin frontend. Khi triển khai frontend với `/api`, cấu hình reverse proxy cho đường dẫn này. `VITE_API_URL` cũ vẫn được chấp nhận khi không khai báo `VITE_API_BASE_URL`. Khởi động lại Vite sau khi đổi biến môi trường. Để xem giao diện không cần server, đặt `VITE_USE_MOCK_API=true` trong `.env.local`.

### Phần FE 1 đã nối với API có trong mã nguồn

| Luồng                                              | Endpoint                                                                                                    |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Đăng nhập, đăng ký, khôi phục phiên, đăng xuất     | `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout`                              |
| Xem và sửa hồ sơ                                   | `GET /users/:id`, `PATCH /users/me`                                                                         |
| Feed và bài viết của người dùng                    | `GET /posts/feed`, `GET /users/:id/posts`                                                                   |
| Xem riêng một bài viết và toàn bộ bình luận        | `GET /posts/:id`, route frontend `/posts/:id`                                                               |
| Tạo, sửa, xóa và quyền riêng tư bài viết           | `POST /posts`, `PATCH/DELETE /posts/:id`                                                                    |
| Like/unlike, bình luận, trả lời, sửa/xóa bình luận | `POST /posts/:id/like`, `POST /posts/:id/comments`, `POST /comments/:id/like`, `PATCH/DELETE /comments/:id` |
| Follow và danh sách kết nối                        | `POST /users/:id/follow`, `GET /users/:id/followers`, `GET /users/:id/following`                            |
| Ảnh bài viết, avatar, ảnh bìa                      | Multipart `POST /media/upload` với `file` và `purpose`                                                      |
| Báo cáo bài viết                                   | `POST /reports`                                                                                             |

Adapter chuẩn hóa phản hồi theo dữ liệu server hiện có: hồ sơ thiếu `location` được coi là chuỗi rỗng; report chấp nhận `id` hoặc `_id`; Feed/Connections dùng metadata phân trang. Sửa hồ sơ chỉ gửi `name`, `bio`, `avatar`, `cover`. Username chỉ đọc và trường Location chỉ có trong mock vì API chưa cập nhật được hai trường này. Bài viết giới hạn 5.000 ký tự, bình luận 2.000 ký tự và tối đa 8 cấp trả lời theo BE 2.

Nhấn thời gian trên PostCard để mở `/posts/:id`. Trang này đọc bài từ API, mở sẵn bình luận và dùng chung các thao tác like, bình luận, sửa, xóa, báo cáo với Feed/Profile. Nội dung đã xóa hoặc không còn quyền xem được thay bằng **Post unavailable**. Các phản hồi ghi dữ liệu đến sau khi đổi tài khoản không được cập nhật cache của tài khoản mới. Liên kết thông báo dạng `/profile/:id#post-...` cuộn tới bài khi danh sách tải xong.

### Đối chiếu phần việc FE 1 của Lợi

Đối chiếu với phần 5 của tài liệu phân công và Swagger đang có trong `server/`:

| Phần việc              | Kết quả phía frontend                                                                                                                                                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đồng bộ nền User/Admin | Dùng chung router, TypeScript, AuthProvider, React Query và API client; giữ giao diện Admin và User hiện có.                                                                                                                                 |
| Auth                   | Login, Register, Me, Logout đã nối API; bảo vệ route, xử lý hết phiên, giữ đường dẫn sau đăng nhập và thử lại khi backend tạm mất kết nối. Forgot Password đã gửi request tới endpoint hiện có; gửi email và reset thật cần BE 1 hoàn thiện. |
| Feed và đăng bài       | Feed có phân trang/infinite scroll, retry và empty state; composer chọn ảnh thật, preview, upload multipart, gửi `mediaId`, chọn audience và tạo bài bằng API.                                                                               |
| Bài viết và tương tác  | Xem chi tiết, like/unlike với optimistic update/rollback, bình luận và trả lời, sửa/xóa bài, like/sửa/xóa bình luận và báo cáo đã có adapter API.                                                                                            |
| Profile và Connections | Xem/sửa hồ sơ, upload/xóa avatar và cover, danh sách bài viết cá nhân, followers/following có phân trang và follow/unfollow đã nối API.                                                                                                      |

Upload thành công cần cấu hình Cloudinary ở backend. Các hạn chế API được ghi rõ bên dưới; chúng không được thay bằng thành công giả trong chế độ API thật. Share/Bookmarks vẫn giữ đúng phạm vi giao diện xem trước đã triển khai trước đó. Chat, realtime, notifications, search, settings và Admin thuộc FE 2 trong tài liệu phân công.

Ngày 12/12/2026 đã đối chiếu OpenAPI trả từ `/api/doc` và kiểm tra trực tiếp 18 nhóm luồng trên backend/Atlas: Auth, hồ sơ, Feed, bài viết, like, bình luận lồng nhau, sửa/xóa, phân quyền, quyền riêng tư theo follow hai chiều, Connections và báo cáo trùng. Kiểm tra trình duyệt dùng API thật bao gồm đăng nhập từ URL bài viết, like, bình luận, sửa hồ sơ, đăng/sửa/xóa bài và bố cục mobile. Hai tài khoản và dữ liệu test tạm đã được dọn sau khi hoàn tất. Upload đã xác nhận trả `503` khi thiếu Cloudinary; chưa xác nhận upload thành công tới Cloudinary hay gửi email đặt lại mật khẩu.

### Các phần cần phối hợp backend

- `/auth/forgot-password` mới tiếp nhận yêu cầu, chưa thực sự tạo token hoặc gửi mail; frontend không xác nhận đã gửi email. Chưa có `/auth/reset-password`, nên màn đặt mật khẩu mới chỉ hoạt động đầy đủ trong mock.
- API đọc bình luận chưa trả `isLiked` của người xem và `editedAt`. Khi chưa biết trạng thái, nút **Like / Unlike** gửi request toggle rỗng; các lần sau dùng trạng thái mà server xác nhận. Frontend giữ cờ like và dấu Edited đã xác nhận trong phiên hiện tại khi làm mới Feed/Profile, không lưu giả thành dữ liệu server. Tải lại trình duyệt sẽ cần backend bổ sung các trường này để khôi phục đầy đủ.
- API Connections hiện đếm trước khi lọc tài khoản bị khóa. Nếu backend trả trang rỗng nhưng `hasMore=true`, frontend báo lỗi phân trang thay vì tải lặp. BE 3 cần đồng bộ cách đếm và lọc.
- API Search của FE 2 chưa trả `isFollowing`; BE 3 và FE 2 cần hoàn thiện trạng thái follow trên kết quả tìm kiếm.
- Share và Bookmarks giữ phần UI xem trước; chưa có endpoint tương ứng trong backend hiện tại.

## Chọn ảnh User

Bài viết hỗ trợ một ảnh; avatar và ảnh bìa có bộ chọn riêng. Có thể xem trước, thay, bỏ ảnh và chọn lại cùng một file. File rỗng, sai định dạng, quá dung lượng hoặc không mở được sẽ báo lỗi và giữ nguyên ảnh hợp lệ trước đó. Trong lúc kiểm tra ảnh hoặc gửi dữ liệu, các thao tác liên quan được khóa; gửi thất bại vẫn giữ nội dung và ảnh đã chọn.

Cấu hình mặc định ở `src/user/constants/images.ts`: JPG, PNG, WebP, GIF; tối đa 5 MB (5 × 1024 × 1024 byte) mỗi ảnh. Đây là giới hạn phía frontend trong lúc chờ thống nhất với backend; backend vẫn cần kiểm tra file theo chính sách chung.

`useImageSelection` giữ riêng file gốc, preview và URL của ảnh đã lưu. Khi dùng mock, ảnh được mã hóa thành data URL. Adapter API thật dùng multipart `POST /media/upload`: bài viết gửi `mediaId`, hồ sơ dùng `secure_url` cho avatar/cover. Bỏ ảnh gửi chuỗi rỗng. Giao diện không gửi URL preview thay cho URL đã upload.

Luồng Cloudinary có adapter nhưng cần xác nhận với dịch vụ và cấu hình thật khi tích hợp. Hồ sơ mock lưu trong trình duyệt nên ảnh lớn có thể vượt dung lượng lưu trữ; khi lưu thất bại, bản nháp và hồ sơ cũ được giữ nguyên.

## Quyền riêng tư, bình luận và đặt lại mật khẩu trong mock

- Form đăng và sửa bài có bộ chọn **Public / Friends / Private**; thẻ bài viết hiển thị nhãn quyền riêng tư. Mock lọc cả Feed và danh sách bài trên Profile: Public cho mọi tài khoản xem, Friends dành cho hai người theo dõi lẫn nhau, Private chỉ tác giả xem. Like, bình luận và báo cáo cũng kiểm tra quyền xem. Trong dữ liệu ban đầu, Maya và Sofia theo dõi lẫn nhau.
- Bình luận và trả lời có **Like/Unlike**, số lượt thích theo tài khoản, và **Edit** dành cho tác giả. Lưu thành công cập nhật các bản hiển thị trên Feed/Profile; lỗi giữ nguyên bản nháp sửa và số lượt thích đã xác nhận. Các thao tác trong cùng nhánh được khóa khi đang gửi. Lượt thích bình luận lưu tại `circlo_mock_comment_likes_v1`; nội dung bài viết, bình luận và chỉnh sửa vẫn tồn tại trong phiên trang hiện tại như mock trước đây.
- Vào `/forgot-password`, nhập email mẫu như `noah@example.com`, `maya@example.com`, `user@circlo.vn` hoặc email đã đăng ký trong trình duyệt. Mock không gửi email: màn xác nhận có nút **Choose a new password** dẫn đến `/reset-password?token=...`. Link có hiệu lực 15 phút, dùng một lần; xin link mới vô hiệu link trước của cùng tài khoản. Form có nhập/xác nhận mật khẩu, hiện/ẩn, báo lỗi không khớp và màn thành công. Link thiếu, sai, hết hạn hoặc đã dùng có hướng dẫn xin lại.
- Mật khẩu demo sau khi reset lưu dạng digest có salt trong `circlo_mock_passwords_v1`, dùng để kiểm tra lần đăng nhập sau. Đây chỉ là dữ liệu demo phía trình duyệt, không thay thế xác thực hoặc đổi mật khẩu thật trên server. Đặt lại mật khẩu mới hiện chỉ bật ở chế độ mock; phần token/email/API thật chờ BE 1.
- Avatar lỗi chuyển sang chữ viết tắt; ảnh bài viết, ảnh bìa và preview có khung dự phòng. Modal dùng `dialog` để giữ focus bên trong, hỗ trợ Escape và trả focus về nút mở; nội dung dài cuộn trong modal. Đóng modal bị khóa khi thao tác đang gửi.

## Giao diện Share và Bookmarks

- Mỗi bài viết có nút **Share** mở form nhập lời dẫn, chọn Public/Friends/Private và **Preview share** để xem bố cục bài chia sẻ. Có thể quay lại chỉnh nội dung hoặc đóng bằng Done, Escape hay nút đóng. Đây mới là giao diện xem trước, chưa tạo bài chia sẻ hoặc gọi API.
- Nút **Save / Saved** lưu hoặc bỏ lưu tạm để xem thử giao diện. Mục **Saved posts** trong menu desktop và menu mobile mở `/saved`, có danh sách bài đã chọn, tìm kiếm, bỏ lưu, mở hồ sơ tác giả và xem trước chia sẻ. Có trạng thái danh sách rỗng và không có kết quả tìm kiếm.
- Bookmarks chỉ giữ trong bộ nhớ khi chuyển trang của tài khoản đang dùng. Tải lại trang, đăng xuất hoặc đổi tài khoản sẽ xóa danh sách xem thử. Chưa dùng LocalStorage và chưa gọi các API share/save.

## Like và follow

Like/unlike và follow/unfollow cập nhật trạng thái, số đếm ngay khi bấm và đồng bộ giữa bảng tin, hồ sơ, tìm kiếm và danh sách kết nối. Nút khóa theo từng bài/người đang gửi; các bản hiển thị cùng một đối tượng dùng chung yêu cầu để tránh toggle trùng. Khi API lỗi, chỉ trạng thái của thao tác thất bại được khôi phục và có thông báo để thử lại. Không có nút tự follow tài khoản đang đăng nhập.

Cache giữ các thay đổi đang chờ khi có truy vấn tải lại và chỉ đối chiếu lại toàn bộ dữ liệu khi các yêu cầu like/follow đã hoàn tất. Đổi tài khoản xóa trạng thái chờ của phiên cũ. Trong danh sách following của chính mình, hàng chỉ được bỏ sau khi unfollow thành công để lỗi gửi vẫn hiển thị tại đúng người.

Mock lưu quan hệ follow và lượt like theo từng tài khoản trong `circlo_mock_social_v1`; tải lại trang vẫn giữ thay đổi. Số follower/following được tính từ các quan hệ giữa các tài khoản mẫu và khớp danh sách. Tổng like giữ phần số liệu mẫu cộng với lượt like của các tài khoản demo. Nội dung bài mới/sửa/xóa vẫn chỉ tồn tại trong phiên trang hiện tại. Khi bật API thật, frontend tiếp tục gọi các endpoint like/follow hiện có; lưu trữ và kiểm tra quan hệ thực tế do backend đảm nhiệm.

## Báo cáo bài viết và xóa bình luận

Menu dấu ba chấm trên bài người khác có **Report post**: chọn lý do, thêm nội dung nếu cần và gửi xác nhận. Lý do **Other** yêu cầu mô tả; toàn bộ lý do gửi đi tối đa 1.000 ký tự. Trong lúc gửi, form và các nút đóng bị khóa; lỗi giữ nguyên nội dung để sửa hoặc gửi lại. Chỉ phản hồi thành công mới hiển thị xác nhận đã gửi. Bài của mình tiếp tục có menu sửa/xóa.

Chỉ bình luận hoặc trả lời do tài khoản hiện tại viết mới có nút **Delete**. Modal cảnh báo khi xóa cả nhánh trả lời; hủy không thay đổi dữ liệu. Xóa thành công loại bỏ đúng nhánh và cập nhật tổng bình luận ở bảng tin/hồ sơ. Gửi thất bại giữ bình luận, modal và bản nháp trả lời. Các thao tác reply/xóa trong cùng cây được khóa khi đang gửi để tránh mất nội dung.

API adapter dùng `POST /reports` với `{ type: 'POST', targetId, reason }` và `DELETE /comments/:id` theo Swagger và phản hồi backend đã kiểm tra. Mock lấy người thao tác từ phiên đăng nhập, kiểm tra quyền sở hữu và chặn báo cáo trùng. Báo cáo demo lưu riêng ở `circlo_mock_post_reports_v1`, chưa chuyển vào kho dữ liệu quản trị của Hang; khi dùng API thật, backend đảm nhiệm việc lưu báo cáo và đưa vào luồng kiểm duyệt. Bình luận demo và việc xóa vẫn chỉ tồn tại trong phiên trang hiện tại.

## Feed và Connections

Feed tự tải một trang khi cuộn gần cuối, đồng thời có nút **Load more posts** và **Refresh**. Giao diện phân biệt tải lần đầu, tải thêm, danh sách rỗng và hết bài. Lỗi tải thêm giữ nguyên các bài đã tải và thử lại đúng trang lỗi; lỗi làm mới yêu cầu tải lại thành công trước khi tải tiếp. Làm mới không xóa bản nháp đăng bài.

Trang Followers/Following tải từng trang 20 người, hiển thị tổng số từ API và số người đã tải, có chuyển tab, **Load more** và **Refresh list**. Popup trên hồ sơ chỉ truy vấn khi mở, xem trước tối đa 6 người trong vùng cuộn và dẫn tới danh sách đầy đủ qua **View all**. Các trang trùng ID được gộp, giữ nguyên vị trí và cập nhật trường dữ liệu mới.

Trong lúc like/follow hoặc thêm/xóa bài đang gửi, phần tải tiếp liên quan được khóa. Sau khi các thao tác hoàn tất, frontend tải lại những trang đã có để xây lại ranh giới phân trang. Danh sách không chèn người vừa follow vào một vị trí chưa biết; người vừa unfollow chỉ bị bỏ sau khi xác nhận thành công. Cache phân trang vẫn đồng bộ trạng thái follow và số đếm với hồ sơ/tìm kiếm/bảng tin.

API đã nối: `GET /posts/feed?page=1&limit=3` và `GET /users/:id/followers?page=1&limit=20` hoặc `/following`, trả `{ data: [...], meta: { page, limit, total, hasMore } }`. Adapter Connections vẫn chấp nhận mảng đầy đủ `User[]` từ endpoint cũ và coi là một trang đã kết thúc. Phản hồi sai trang, trang rỗng nhưng còn dữ liệu, hoặc tải thêm toàn ID đã có sẽ báo lỗi để tránh tải lặp; dùng **Refresh**/**Refresh list** để khôi phục. BE 3 vẫn cần đồng bộ tổng số và phân trang sau khi lọc tài khoản bị khóa như ghi trong phần cần phối hợp backend.

## Kiểm tra

```powershell
npm run typecheck
npm run typecheck:tests
npm run build
npm test
```

`npm test` chạy lần lượt hai bộ trình duyệt bên dưới. Có thể chạy riêng bằng `npm run test:e2e` hoặc `npm run test:errors`. `typecheck:tests` kiểm tra kiểu của mã test, fixture và cấu hình Playwright, tách khỏi mã ứng dụng.

| Bộ kiểm tra                           | Nội dung                                                                                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `integration.spec.ts`                 | Khôi phục phiên, phân quyền Admin/User, đăng ký/hồ sơ, bài viết/bình luận, tìm kiếm/follow, thông báo/tin nhắn, menu Admin và bố cục mobile                                     |
| `api-errors/auth.spec.ts`             | Đăng nhập thất bại/thử lại, kiểm tra mật khẩu ngắn, giữ form đăng ký khi lỗi, quên mật khẩu không phát sinh lỗi chưa xử lý                                                      |
| `api-errors/backend-contract.spec.ts` | DTO hồ sơ và payload được backend hỗ trợ, phản hồi sau đăng xuất, like/sửa bình luận khi API đọc thiếu cờ, report `_id`, Share/Bookmarks mobile và tiếp nhận khôi phục mật khẩu |
| `api-errors/post-detail.spec.ts`      | Xem bài theo URL, bình luận mở sẵn, like/sửa/xóa đồng bộ, retry, bài không còn quyền xem, quay lại bài sau đăng nhập và khôi phục phiên khi backend tạm lỗi                     |
| `api-errors/images.spec.ts`           | Đổi/bỏ/chọn lại ảnh, sai định dạng/rỗng/quá dung lượng/hỏng, avatar và cover độc lập, payload xóa ảnh và bytes ảnh mới                                                          |
| `api-errors/user-errors.spec.ts`      | Lỗi đăng/sửa/xóa bài, like, bình luận/trả lời, lưu hồ sơ, lỗi mạng và thử lại Feed/Connections                                                                                  |
| `api-errors/feed-connections.spec.ts` | Tải thêm tự động/thủ công, giữ bản nháp khi lỗi, phân trang/tổng số/trùng ID, làm mới phục hồi, popup trên mobile                                                               |
| `api-errors/social-flows.spec.ts`     | Like/follow cập nhật ngay và đồng bộ cache, thao tác đồng thời, báo cáo bài, quyền và luồng xóa bình luận/nhánh trả lời                                                         |

Trên Windows công cụ dùng Chrome đã cài; máy khác chạy `npx playwright install chromium` trước. Có thể chọn browser bằng biến `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. E2E dùng mock ở cổng 5175. Bộ `test:errors` dùng cổng 5176, bật API adapter Axios thật và giả lập phản hồi HTTP bằng Playwright; không cần backend chạy. Các test kiểm tra lỗi JavaScript chưa xử lý và yêu cầu HTTP ngoài dự kiến, đồng thời dùng tín hiệu chờ có kiểm soát cho thao tác đang gửi. Kiểm tra tải tự động có cả cuộn trang với observer thật và observer điều khiển riêng để kiểm tra chính xác thao tác đồng thời; các trường hợp tải thủ công tắt observer.

Khi test thất bại, ảnh chụp và trace nằm trong `test-results/e2e` hoặc `test-results/api-errors`; Playwright in đường dẫn và lệnh mở trace trong terminal. Kết quả test không đưa vào Git. Hai bộ tự động trên không dùng database thật. Kiểm tra riêng với backend/Atlas đã được thực hiện theo phần FE 1 ở trên; gửi email và upload thành công tới Cloudinary vẫn cần dịch vụ backend được cấu hình đầy đủ.

## Tích hợp với hang

Nhánh làm lại bắt đầu từ `main` tại `c86bf3b`, có toàn bộ `hang` tại `29d9a37` trong lịch sử. Không xóa hay thay thế các trang Admin để đưa giao diện User vào; các thay đổi dùng chung tập trung ở entrypoint, router, cấu hình Vite và dependency. Khi phát triển tiếp, đặt tính năng User trong `src/user` và Admin trong `src/admin`; phối hợp thay đổi các file dùng chung qua PR.
