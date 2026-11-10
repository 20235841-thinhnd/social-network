import { useState } from 'react';
import {
  Save,
  Bell,
  ShieldCheck,
  AlertTriangle,
  Wrench,
  Database,
  LockKeyhole,
} from 'lucide-react';
export default function SettingsPage() {
  const [saved, setSaved] = useState(false);
  return (
    <section className="card admin-settings-page">
      <div className="admin-settings-heading">
        <h3>Thiết lập quản trị</h3>
        <p>Cấu hình kiểm duyệt, thông báo, bảo mật và vận hành hệ thống.</p>
      </div>
      <div className="admin-setting-list">
        <label>
          <span>
            <ShieldCheck />
            <span>
              <b>Yêu cầu duyệt báo cáo</b>
              <small>Báo cáo phải được quản trị viên xác nhận trước khi đóng.</small>
            </span>
          </span>
          <input type="checkbox" defaultChecked />
        </label>
        <label>
          <span>
            <AlertTriangle />
            <span>
              <b>Cảnh báo hoạt động đáng ngờ</b>
              <small>Thông báo khi phát hiện hành vi tài khoản bất thường.</small>
            </span>
          </span>
          <input type="checkbox" defaultChecked />
        </label>
        <label>
          <span>
            <Bell />
            <span>
              <b>Thông báo trình duyệt</b>
              <small>Nhận thông báo ngay khi có báo cáo mới.</small>
            </span>
          </span>
          <input type="checkbox" defaultChecked />
        </label>
        <label>
          <span>
            <LockKeyhole />
            <span>
              <b>Bảo vệ thao tác nhạy cảm</b>
              <small>Yêu cầu xác nhận khi khóa tài khoản hoặc xóa nội dung.</small>
            </span>
          </span>
          <input type="checkbox" defaultChecked />
        </label>
        <label>
          <span>
            <Database />
            <span>
              <b>Sao lưu dữ liệu cục bộ</b>
              <small>Tự động lưu thay đổi quản trị trong trình duyệt.</small>
            </span>
          </span>
          <input type="checkbox" defaultChecked />
        </label>
        <label>
          <span>
            <Wrench />
            <span>
              <b>Chế độ bảo trì</b>
              <small>Tạm ngừng truy cập hệ thống trong thời gian bảo trì.</small>
            </span>
          </span>
          <input type="checkbox" />
        </label>
      </div>
      <button className="settings-save preference-save" onClick={() => setSaved(true)}>
        <Save />
        {saved ? 'Đã lưu thiết lập' : 'Lưu thiết lập quản trị'}
      </button>
    </section>
  );
}
