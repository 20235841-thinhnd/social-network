import { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Users,
  Sparkles,
} from 'lucide-react';
import CircloLogo from '../components/CircloLogo';
export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('admin@circlo.vn');
  const [password, setPassword] = useState('admin123');
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const submit = e => {
    e.preventDefault();
    const admin = email === 'admin@circlo.vn' && password === 'admin123';
    const user = email === 'user@circlo.vn' && password === 'user123';
    if (!admin && !user) {
      setError('Email hoặc mật khẩu không đúng.');
      return;
    }
    onLogin(
      admin
        ? { id: 'ADM-001', name: 'Maya Chen', role: 'Admin' }
        : { id: 'USR-1001', name: 'Nguyễn Minh Anh', role: 'User' }
    );
  };
  return (
    <div className="login">
      <section>
        <CircloLogo light />
        <div>
          <small className="eyebrow">
            <Sparkles /> BETTER TOGETHER
          </small>
          <h1>
            Nơi mọi kết nối
            <br />
            đều có ý nghĩa.
          </h1>
          <p>Đăng nhập một lần cho cả người dùng và quản trị viên.</p>
          <div className="login-benefits">
            <span>
              <Users /> Cộng đồng kết nối
            </span>
            <span>
              <ShieldCheck /> Không gian an toàn
            </span>
          </div>
        </div>
        <em>© 2026 Circlo. Social network.</em>
      </section>
      <form onSubmit={submit} className="login-card">
        <small>CHÀO MỪNG TRỞ LẠI</small>
        <h2>Đăng nhập Circlo</h2>
        <p>Hệ thống tự điều hướng theo vai trò tài khoản.</p>
        <label>Địa chỉ email</label>
        <div className="auth-input">
          <Mail />
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
        </div>
        <label>Mật khẩu</label>
        <div className="auth-input">
          <LockKeyhole />
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />
          <button type="button" onClick={() => setShowPassword(!showPassword)}>
            {showPassword ? <EyeOff /> : <Eye />}
          </button>
        </div>
        <button type="button" className="link" onClick={() => setForgot(!forgot)}>
          Quên mật khẩu?
        </button>
        {forgot && <div className="success">Đã gửi liên kết khôi phục đến email của bạn.</div>}
        {error && <div className="success">{error}</div>}
        <button className="primary full">
          Đăng nhập <ArrowRight />
        </button>
        <p className="hint">
          Admin: admin@circlo.vn / admin123
          <br />
          User: user@circlo.vn / user123
        </p>
      </form>
    </div>
  );
}
