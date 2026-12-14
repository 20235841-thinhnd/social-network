import ReportsPage from '../reports/ReportsPage';

// Admin không đọc tin nhắn riêng tư; chỉ xử lý các báo cáo có loại MESSAGE do người dùng gửi.
export default function MessageManagementPage(props) {
  return <ReportsPage {...props} fixedType="MESSAGE" />;
}
