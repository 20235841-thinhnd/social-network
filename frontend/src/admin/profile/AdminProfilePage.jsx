import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Save, KeyRound, UserRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../user/hooks/useAuth';
import { getErrorMessage } from '../../user/services/api/apiClient';
import { adminApi } from '../services/adminApi';
import { initials } from '../services/mappers';

export default function AdminProfilePage({ mode = 'profile', notify }) {
  return mode === 'password' ? <PasswordForm notify={notify} /> : <ProfileForm notify={notify} />;
}

function ProfileForm({ notify }) {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const save = useMutation({
    mutationFn: adminApi.updateProfile,
    onSuccess: updated => {
      setUser(updated);
      notify('Đã cập nhật thông tin cá nhân');
    },
    onError: error => notify(getErrorMessage(error, 'Không lưu được hồ sơ.'), 'error'),
  });
  return (
    <div className="settings profile-settings single-profile-card">
      <form
        className="card"
        onSubmit={event => {
          event.preventDefault();
          if (!name.trim()) return notify('Họ và tên không được để trống.', 'error');
          save.mutate({ name: name.trim(), bio: bio.trim() });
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
          <i>{initials(user?.name)}</i>
          <p>
            <b>{user?.name}</b>
            <small>Quản trị viên · @{user?.username}</small>
          </p>
        </div>
        <div className="settings-form-grid">
          <label>
            Họ và tên
            <input value={name} onChange={e => setName(e.target.value)} />
          </label>
          <label>
            Email
            <input value={user?.email ?? ''} readOnly title="Email không thể thay đổi" />
          </label>
          <label>
            Giới thiệu
            <input
              value={bio}
              onChange={e => setBio(e.target.value)}
              placeholder="Giới thiệu ngắn"
            />
          </label>
        </div>
        <button className="settings-save" disabled={save.isPending}>
          <Save />
          {save.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
        </button>
      </form>
    </div>
  );
}

function PasswordForm({ notify }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));
  const change = useMutation({
    mutationFn: adminApi.changePassword,
    onSuccess: result => {
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      notify(result.message || 'Đổi mật khẩu thành công');
    },
    onError: error => notify(getErrorMessage(error, 'Không đổi được mật khẩu.'), 'error'),
  });
  const submit = event => {
    event.preventDefault();
    if (!form.currentPassword || !form.newPassword)
      return notify('Vui lòng nhập đầy đủ mật khẩu.', 'error');
    if (form.newPassword.length < 6)
      return notify('Mật khẩu mới phải có tối thiểu 6 ký tự.', 'error');
    if (form.newPassword !== form.confirm) return notify('Xác nhận mật khẩu không khớp.', 'error');
    change.mutate({ currentPassword: form.currentPassword, newPassword: form.newPassword });
  };
  return (
    <div className="settings profile-settings single-profile-card">
      <form className="card" onSubmit={submit}>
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
        <input
          type="password"
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={set('currentPassword')}
        />
        <label>Mật khẩu mới</label>
        <input
          type="password"
          autoComplete="new-password"
          value={form.newPassword}
          onChange={set('newPassword')}
        />
        <label>Xác nhận mật khẩu</label>
        <input
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={set('confirm')}
        />
        <div className="password-hint">
          <ShieldCheck />
          <span>
            <b>Mật khẩu an toàn</b>
            <small>Tối thiểu 6 ký tự; nên kết hợp chữ hoa, chữ thường và số.</small>
          </span>
        </div>
        <button className="settings-save" disabled={change.isPending}>
          <KeyRound />
          {change.isPending ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
        </button>
      </form>
    </div>
  );
}
