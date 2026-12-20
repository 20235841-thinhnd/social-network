# Cân bằng tải Circlo

## Cấu trúc

Ứng dụng chạy trên một máy bằng Docker Compose v2 với Linux containers (đã thử với v2.35.1).
Khởi tạo khóa, chạy cụm và tạo tài khoản demo theo [hướng dẫn ở thư mục gốc](../README.md#cách-2-cân-bằng-tải-bằng-docker-compose).
Chạy các lệnh dưới đây từ thư mục `social-network`.

| Thành phần | Cấu hình mặc định |
| --- | --- |
| Nginx | Chỉ mở `127.0.0.1:5000`, chuyển HTTP đến bản sao có ít kết nối đang xử lý nhất. |
| API | Hai tiến trình Next.js + Socket.IO độc lập, chung khóa JWT. Header `X-Circlo-Instance` cho biết container đã xử lý yêu cầu. |
| MongoDB | Replica set `rs0` một thành viên để hỗ trợ transaction. Mỗi bản sao API có pool tối đa 40 kết nối dữ liệu. |
| Redis | Pub/Sub cho Socket.IO, danh sách phiên đã đăng xuất và trạng thái online dùng chung. |
| Vite | Chạy riêng trên cổng 5173. Cả `/api` và `/socket.io` đều được chuyển tới cổng 5000. |

Nginx cập nhật danh sách backend qua Docker DNS mỗi 3 giây. Khi gặp lỗi kết nối,
timeout, 502 hoặc 504, Nginx có thể thử thêm một bản sao. Cấu hình giữ mặc định
của Nginx để tránh gửi lại POST/PATCH đã chuyển đến backend. Socket.IO dùng IP
để giữ phiên polling và nâng cấp WebSocket trên cùng một bản sao. Các client
đi qua cùng một proxy có thể tập trung vào một bản sao. Khi thay đổi số bản sao
hoặc khi một bản sao dừng, client realtime có thể phải kết nối lại.

Trong cụm, `GET /api/health` kiểm tra trạng thái kết nối MongoDB, Redis và Pub/Sub.
API trả 503 khi mất kết nối dùng chung. Chạy `npm run dev` trong `server`
vẫn hỗ trợ một backend với Redis tùy chọn.

## Vận hành và kiểm tra

```sh
docker compose ps
docker compose logs --tail 30 gateway
node tests/load/smoke.mjs
docker compose up -d --wait --scale api=3
```

Sau khi tăng hoặc giảm số bản sao, chờ khoảng 5 giây để Nginx cập nhật địa chỉ
qua Docker DNS rồi kiểm tra với số bản sao thực tế. Trong PowerShell dùng
`$env:EXPECT_REPLICAS=3` trước khi chạy `node tests/load/smoke.mjs`. Xóa biến bằng
`Remove-Item Env:EXPECT_REPLICAS`. Để trở về hai bản sao, chạy
`docker compose up -d --wait --scale api=2`.

Bài kiểm tra dùng tài khoản demo `noah@example.com`, đối chiếu header của các phản hồi,
kiểm tra phiên Socket.IO polling và nâng cấp lên WebSocket, sau đó xác nhận mọi bản sao đều từ chối token đã đăng xuất.
Để mô phỏng sự cố trên cụm mặc định, dừng một bản sao bằng `docker stop circlo-api-2`,
kiểm tra với `EXPECT_REPLICAS=1`, rồi khôi phục bằng `docker compose up -d --wait`.

## Đo tải

```sh
docker compose run --rm k6
docker compose run --rm -e VUS=100 -e DURATION=30s k6
docker compose run --rm -e VUS=500 -e PAUSE=3 -e DURATION=30s k6
docker compose run --rm -e VUS=1000 -e PAUSE=5 -e DURATION=30s k6
```

k6 chỉ gọi gateway trong mạng Docker. Kịch bản đăng nhập một lần bằng tài khoản
`user@circlo.vn`, tạo 10 bài riêng tư, luân phiên đọc hồ sơ và bảng tin, rồi xóa
các bài đã tạo trong bước dọn dẹp. Nếu buộc dừng k6 giữa chừng, các bài thử có thể còn lại.

- `VUS` là số người dùng ảo cùng dùng một tài khoản. `PAUSE` là số giây nghỉ sau mỗi lượt đọc.
  Tăng cả hai cùng tỷ lệ giúp so sánh các mức đồng thời với tốc độ gửi gần nhau.
- `api_reads` đếm lượt đọc và tốc độ đọc. `read_latency` đo thời gian của riêng hai API.
  Mặc định k6 yêu cầu p95 dưới 1.500 ms (đổi bằng `P95_MS`), tỷ lệ HTTP lỗi dưới 1%,
  trên 99% kiểm tra thành công và không có lượt đọc bị giới hạn (429).
- Nginx giới hạn theo IP, tối đa 300 yêu cầu/giây với burst 150 và thêm giới hạn
  30 lần/phút với burst 10 cho POST đăng nhập, đăng ký và quên mật khẩu.
  Các lượt đọc của một container k6 chia sẻ cùng hạn mức.
- So sánh 1, 2 và 3 bản sao bằng `--scale api=N` với cùng `VUS`, `PAUSE`, dữ liệu và thời lượng.
  Kết quả trên máy phát triển phụ thuộc vào CPU, bộ nhớ và dữ liệu. Cụm này vẫn cần
  một Nginx, một MongoDB, một Redis và máy chủ Docker duy nhất.

## Kết quả trên máy phát triển ngày 20/12/2026

Mỗi hàng là một lần chạy k6 với thời lượng đặt là 30 giây. Cả k6 và cụm backend
cùng chạy trong Docker Desktop trên một máy. Dữ liệu thử gồm 10 bài riêng tư
của một tài khoản demo. Mỗi người dùng ảo luân phiên đọc `/api/auth/me` và
`/api/posts/feed?page=1&limit=10`, có thời gian nghỉ giữa các lượt.

| Bản sao API | Người dùng ảo | Nghỉ mỗi lượt | Lượt đọc | Thời gian đọc trung bình | p95 | Lỗi HTTP |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 100 | 1 giây | 2.793 | 78,32 ms | 216,99 ms | 0 |
| 2 | 100 | 1 giây | 2.871 | 46,13 ms | 158,52 ms | 0 |
| 2 | 500 | 3 giây | 4.790 | 132,33 ms | 420,84 ms | 0 |
| 2 | 1.000 | 5 giây | 5.847 | 176,17 ms | 477,66 ms | 0 |

Ở mức 100 người dùng ảo với hai bản sao, log Nginx ghi nhận 1.431 và 1.440 lượt đọc
trên từng bản sao. Sau khi dừng một bản sao, kịch bản kiểm tra phiên và bài đo
100 người dùng ảo đều thành công trên bản sao còn lại. Cả bốn lần chạy đều không
có lượt đọc bị giới hạn. Đã kiểm tra các bài thử được xóa sau khi chạy.

Các kiểm tra vận hành riêng cũng ghi nhận các trường hợp sau.

- Khi tăng lên ba bản sao, cả ba đều nhận yêu cầu. Lúc giảm từ ba về hai,
  một lần nâng cấp WebSocket trả 400 khi danh sách máy chủ thay đổi. Kết nối mới
  thành công sau khi DNS cập nhật, cả khi đi qua proxy Vite.
- Khi dừng Redis, cả hai bản sao trả 503 trên `/api/health`. Khi Redis chạy lại,
  cả hai tự kết nối lại và vượt qua kiểm tra trạng thái online, WebSocket và đăng xuất.
- Khi gửi liên tiếp các yêu cầu đăng nhập với dữ liệu rỗng, Nginx trả 429 và
  `Retry-After: 2` cho các yêu cầu vượt hạn mức.

Chỉ hai hàng đầu có cùng tải đầu vào để so sánh. p95 là mốc thời gian mà 95% lượt đọc
hoàn thành trong khoảng đó. Cần đo riêng khi có nhiều tài khoản, dữ liệu lớn, ghi liên tục,
upload hoặc nhiều phiên chat. Các số liệu này chưa xác định công suất tối đa của hệ thống.

## Cấu hình và dữ liệu

Trong `.env` ở thư mục gốc có thể đặt `MONGO_MAX_POOL_SIZE`, `CIRCLO_PORT`,
`FRONTEND_URL` và ba biến `CLOUDINARY_*` theo `server/.env.example`.
Nếu đổi cổng, cập nhật URL API của frontend và đặt biến môi trường `CIRCLO_PORT`
cho lệnh Node kiểm tra. Không đưa các khóa hay chuỗi kết nối bên ngoài vào ảnh Docker.

`docker compose down` dừng cụm và giữ lại hai volume dữ liệu. Dùng
`docker compose up -d --wait` để chạy lại, thêm `--build` khi thay đổi mã server.
