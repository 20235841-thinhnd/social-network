import { useState } from 'react';
import { Save, KeyRound, RotateCcw, UserRound, ShieldCheck } from 'lucide-react';
export default function AdminProfilePage({ onReset, mode = 'profile' }) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="settings profile-settings single-profile-card">
      {mode === 'profile' && (
        <form
          className="card"
          onSubmit={event => {
            event.preventDefault();
            setSaved(true);
          }}
        >
          <div className="settings-heading">
            <span>
              <UserRound />
            </span>
            <div>
              <h3>Thông tin cá nhân</h3>
              <p>Cập nhật hồ sơ quản trị viên</p>
            </div>
          </div>
          <div className="profile">
            <i>MC</i>
            <p>
              <b>Maya Chen</b>
              <small>Super Administrator</small>
            </p>
          </div>
          <div className="settings-form-grid">
            <label>
              Họ và tên
              <input defaultValue="Maya Chen" />
            </label>
            <label>
              Email
              <input defaultValue="admin@circlo.vn" />
            </label>
            <label>
              Số điện thoại
              <input defaultValue="0901 234 567" />
            </label>
            <label>
              Chức danh
              <input defaultValue="Quản trị viên hệ thống" />
            </label>
          </div>
          <button className="settings-save">
            <Save />
            {saved ? 'Đã lưu thay đổi' : 'Lưu thay đổi'}
          </button>
        </form>
      )}
      {mode === 'password' && (
        <form
          className="card"
          onSubmit={event => {
            event.preventDefault();
            alert('Đã cập nhật mật khẩu (demo).');
          }}
        >
          <div className="settings-heading security">
            <span>
              <KeyRound />
            </span>
            <div>
              <h3>Đổi mật khẩu</h3>
              <p>Bảo vệ tài khoản của bạn</p>
            </div>
          </div>
          <label>Mật khẩu hiện tại</label>
          <input type="password" />
          <label>Mật khẩu mới</label>
          <input type="password" />
          <label>Xác nhận mật khẩu</label>
          <input type="password" />
          <div className="password-hint">
            <ShieldCheck />
            <span>
              <b>Mật khẩu an toàn</b>
              <small>Tối thiểu 8 ký tự, gồm chữ hoa và số.</small>
            </span>
          </div>
          <button className="settings-save">
            <KeyRound />
            Cập nhật mật khẩu
          </button>
          <button type="button" className="reset" onClick={onReset}>
            <RotateCcw />
            Khôi phục dữ liệu mẫu
          </button>
        </form>
      )}
    </div>
  );
}
