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

Admin dùng nguyên `storageService` và dữ liệu `circlo_admin_data` của `hang`. `auth.api.ts` tạo phiên `circlo_session` theo định dạng Admin cũ và lưu token User; đăng xuất xóa cả hai. Các phiên demo có sẵn của `hang` cũng được khôi phục. Mock User vẫn là dữ liệu phía trình duyệt; tài khoản đăng ký và thay đổi hồ sơ được lưu cục bộ, các thao tác bài viết/tin nhắn là demo trong phiên trang hiện tại.

## Backend

Sao chép `.env.example` thành `.env.local` khi cần đổi cấu hình. Mặc định dùng mock và chưa cần backend:

```env
VITE_USE_MOCK_API=true
VITE_API_BASE_URL=http://localhost:5000/api
```

Đặt `VITE_USE_MOCK_API=false` để các API adapter User gọi backend. `VITE_API_URL` của nền `hang` vẫn được chấp nhận nếu không khai báo `VITE_API_BASE_URL`. Giao diện quản trị tiếp tục dùng store demo cũ; việc nối API Admin là công việc riêng. Xác thực thực tế cần được kiểm tra ở backend.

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

API adapter dùng `POST /reports` với `{ type: 'POST', targetId, reason }` và `DELETE /comments/:id` theo đặc tả; DTO thực tế vẫn cần đối chiếu khi backend sẵn sàng. Mock lấy người thao tác từ phiên đăng nhập, kiểm tra quyền sở hữu và chặn báo cáo trùng. Báo cáo demo lưu riêng ở `circlo_mock_post_reports_v1`, chưa chuyển vào kho dữ liệu quản trị của Hang; khi dùng API thật, backend đảm nhiệm việc lưu báo cáo và đưa vào luồng kiểm duyệt. Bình luận demo và việc xóa vẫn chỉ tồn tại trong phiên trang hiện tại.

## Feed và Connections

Feed tự tải một trang khi cuộn gần cuối, đồng thời có nút **Load more posts** và **Refresh**. Giao diện phân biệt tải lần đầu, tải thêm, danh sách rỗng và hết bài. Lỗi tải thêm giữ nguyên các bài đã tải và thử lại đúng trang lỗi; lỗi làm mới yêu cầu tải lại thành công trước khi tải tiếp. Làm mới không xóa bản nháp đăng bài.

Trang Followers/Following tải từng trang 20 người, hiển thị tổng số từ API và số người đã tải, có chuyển tab, **Load more** và **Refresh list**. Popup trên hồ sơ chỉ truy vấn khi mở, xem trước tối đa 6 người trong vùng cuộn và dẫn tới danh sách đầy đủ qua **View all**. Các trang trùng ID được gộp, giữ nguyên vị trí và cập nhật trường dữ liệu mới.

Trong lúc like/follow hoặc thêm/xóa bài đang gửi, phần tải tiếp liên quan được khóa. Sau khi các thao tác hoàn tất, frontend tải lại những trang đã có để xây lại ranh giới phân trang. Danh sách không chèn người vừa follow vào một vị trí chưa biết; người vừa unfollow chỉ bị bỏ sau khi xác nhận thành công. Cache phân trang vẫn đồng bộ trạng thái follow và số đếm với hồ sơ/tìm kiếm/bảng tin.

API dự kiến: `GET /posts/feed?page=1&limit=3` và `GET /users/:id/followers?page=1&limit=20` hoặc `/following`, trả `{ data: [...], meta: { page, limit, total, hasMore } }`. Adapter Connections vẫn chấp nhận mảng đầy đủ `User[]` từ endpoint cũ và coi là một trang đã kết thúc. Phản hồi sai trang, trang rỗng nhưng còn dữ liệu, hoặc tải thêm toàn ID đã có sẽ báo lỗi để tránh tải lặp; dùng **Refresh**/**Refresh list** để khôi phục. Cần đối chiếu DTO và thứ tự sắp xếp ổn định khi backend sẵn sàng.

## Kiểm tra

```powershell
npm run typecheck
npm run typecheck:tests
npm run build
npm test
```

`npm test` chạy lần lượt hai bộ trình duyệt bên dưới. Có thể chạy riêng bằng `npm run test:e2e` hoặc `npm run test:errors`. `typecheck:tests` kiểm tra kiểu của mã test, fixture và cấu hình Playwright, tách khỏi mã ứng dụng.

| Bộ kiểm tra                           | Nội dung                                                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `integration.spec.ts`                 | Khôi phục phiên, phân quyền Admin/User, đăng ký/hồ sơ, bài viết/bình luận, tìm kiếm/follow, thông báo/tin nhắn, menu Admin và bố cục mobile |
| `api-errors/auth.spec.ts`             | Đăng nhập thất bại/thử lại, kiểm tra mật khẩu ngắn, giữ form đăng ký khi lỗi, quên mật khẩu không phát sinh lỗi chưa xử lý                  |
| `api-errors/images.spec.ts`           | Đổi/bỏ/chọn lại ảnh, sai định dạng/rỗng/quá dung lượng/hỏng, avatar và cover độc lập, payload xóa ảnh và bytes ảnh mới                      |
| `api-errors/user-errors.spec.ts`      | Lỗi đăng/sửa/xóa bài, like, bình luận/trả lời, lưu hồ sơ, lỗi mạng và thử lại Feed/Connections                                              |
| `api-errors/feed-connections.spec.ts` | Tải thêm tự động/thủ công, giữ bản nháp khi lỗi, phân trang/tổng số/trùng ID, làm mới phục hồi, popup trên mobile                           |
| `api-errors/social-flows.spec.ts`     | Like/follow cập nhật ngay và đồng bộ cache, thao tác đồng thời, báo cáo bài, quyền và luồng xóa bình luận/nhánh trả lời                     |

Trên Windows công cụ dùng Chrome đã cài; máy khác chạy `npx playwright install chromium` trước. Có thể chọn browser bằng biến `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. E2E dùng mock ở cổng 5175. Bộ `test:errors` dùng cổng 5176, bật API adapter Axios thật và giả lập phản hồi HTTP bằng Playwright; không cần backend chạy. Các test kiểm tra lỗi JavaScript chưa xử lý và yêu cầu HTTP ngoài dự kiến, đồng thời dùng tín hiệu chờ có kiểm soát cho thao tác đang gửi. Kiểm tra tải tự động có cả cuộn trang với observer thật và observer điều khiển riêng để kiểm tra chính xác thao tác đồng thời; các trường hợp tải thủ công tắt observer.

Khi test thất bại, ảnh chụp và trace nằm trong `test-results/e2e` hoặc `test-results/api-errors`; Playwright in đường dẫn và lệnh mở trace trong terminal. Kết quả test không đưa vào Git. Các bộ này chưa xác nhận backend, gửi email thực tế hay upload Cloudinary; cần kiểm tra tích hợp sau khi nhóm chốt API và dịch vụ lưu ảnh.

## Tích hợp với hang

Nhánh làm lại bắt đầu từ `main` tại `c86bf3b`, có toàn bộ `hang` tại `29d9a37` trong lịch sử. Không xóa hay thay thế các trang Admin để đưa giao diện User vào; các thay đổi dùng chung tập trung ở entrypoint, router, cấu hình Vite và dependency. Khi phát triển tiếp, đặt tính năng User trong `src/user` và Admin trong `src/admin`; phối hợp thay đổi các file dùng chung qua PR.
