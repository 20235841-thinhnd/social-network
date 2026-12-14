// POST /api/reports — người dùng gửi báo cáo vi phạm (đúng đường dẫn trong tài liệu đặc tả và
// frontend reports.api.ts). Dùng chung xử lý với /api/admin/reports để không lặp logic.
export { POST } from '../admin/reports/route';
