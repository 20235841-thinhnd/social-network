import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  Bell,
  LogOut,
  Menu,
  X,
  Search,
  ChevronDown,
  MessageCircle,
  Send,
  Bot,
  UserRound,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import { adminMenu } from '../config/adminMenu';
import CircloLogo from '../../shared/components/CircloLogo';
import { useAuth } from '../../user/hooks/useAuth';
import { initials } from '../services/mappers';
import { useAdminReports } from '../services/useAdminData';
import { ThemeToggle } from '../../shared/theme/ThemeToggle';
export default function AdminLayout({ page, setPage, onLogout, children }) {
  const [sidebar, setSidebar] = useState(false),
    [popup, setPopup] = useState(false),
    [chatOpen, setChatOpen] = useState(false),
    [message, setMessage] = useState(''),
    [adminPopup, setAdminPopup] = useState(false);
  const { user } = useAuth();
  const adminName = user?.name || 'Quản trị viên';
  const adminInitials = initials(adminName);
  // Chuông thông báo của admin = các báo cáo vi phạm đang chờ xử lý.
  const pendingReports = (useAdminReports().data ?? []).filter(x => x.statusCode === 'PENDING');
  const unread = pendingReports.length;
  useEffect(() => {
    if (!sidebar) return;
    const onKeyDown = event => {
      if (event.key === 'Escape') setSidebar(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebar]);
  return (
    <div className="shell">
      <aside id="admin-navigation" className={sidebar ? 'open' : ''}>
        <div className="brand">
          <CircloLogo light />
          <button onClick={() => setSidebar(false)} aria-label="Đóng menu quản trị">
            <X />
          </button>
        </div>
        <em>QUẢN TRỊ</em>
        <nav>
          {adminMenu.map(([key, label, Icon]) => (
            <button
              className={page === key ? 'active' : ''}
              key={key}
              onClick={() => {
                setPage(key);
                setSidebar(false);
              }}
            >
              <Icon />
              {label}
              {key === 'reports' && unread > 0 && <span>{unread}</span>}
            </button>
          ))}
        </nav>
        <button className="logout" onClick={onLogout}>
          <LogOut />
          Đăng xuất
        </button>
      </aside>
      <main>
        <header>
          <button className="hamb" onClick={() => setSidebar(true)} aria-label="Mở menu quản trị" aria-expanded={sidebar} aria-controls="admin-navigation">
            <Menu />
          </button>
          <div>
            <small>TRUNG TÂM QUẢN TRỊ</small>
            <h3>
              {page === 'profile'
                ? 'Thông tin cá nhân'
                : page === 'password'
                  ? 'Đổi mật khẩu'
                  : adminMenu.find(item => item[0] === page)?.[1]}
            </h3>
          </div>
          <div className="head-actions">
            <Link className="admin-return" to="/" aria-label="Quay về trang người dùng">
              <ArrowLeft aria-hidden="true" />
              <span>Về trang người dùng</span>
            </Link>
            <label className="global-search">
              <Search />
              <input placeholder="Tìm kiếm nhanh..." />
              <kbd>⌘ K</kbd>
            </label>
            <ThemeToggle />
            <button className="bell" onClick={() => setPopup(!popup)}>
              <Bell />
              {unread > 0 && <i>{unread}</i>}
            </button>
            <button
              className="admin"
              onClick={() => {
                setAdminPopup(!adminPopup);
                setPopup(false);
              }}
              title="Mở menu tài khoản"
            >
              <i>{adminInitials}</i>
              <p>
                <b>{adminName}</b>
                <small>Quản trị viên</small>
              </p>
              <ChevronDown />
            </button>
            {adminPopup && (
              <div className="admin-popup">
                <div className="admin-popup-head">
                  <i>{adminInitials}</i>
                  <span>
                    <b>{adminName}</b>
                    <small>{user?.email}</small>
                  </span>
                </div>
                <button
                  onClick={() => {
                    setPage('profile');
                    setAdminPopup(false);
                  }}
                >
                  <UserRound />
                  <span>
                    <b>Thông tin cá nhân</b>
                    <small>Xem và cập nhật hồ sơ</small>
                  </span>
                </button>
                <button
                  onClick={() => {
                    setPage('password');
                    setAdminPopup(false);
                  }}
                >
                  <KeyRound />
                  <span>
                    <b>Đổi mật khẩu</b>
                    <small>Cập nhật thông tin bảo mật</small>
                  </span>
                </button>
                <button className="popup-logout" onClick={onLogout}>
                  <LogOut />
                  <span>
                    <b>Đăng xuất</b>
                    <small>Kết thúc phiên làm việc</small>
                  </span>
                </button>
              </div>
            )}
          </div>
          {popup && (
            <div className="pop">
              <header>
                <b>Báo cáo chờ xử lý</b>
              </header>
              {pendingReports.slice(0, 3).map(item => (
                <div className="new" key={item.id}>
                  <i></i>
                  <p>
                    <b>
                      {item.type}: {item.reason}
                    </b>
                    <span>Bởi {item.reporter}</span>
                    <small>{item.date}</small>
                  </p>
                </div>
              ))}
              {!pendingReports.length && <p className="empty">Không có báo cáo nào đang chờ.</p>}
              <button
                onClick={() => {
                  setPage('reports');
                  setPopup(false);
                }}
              >
                Xem tất cả báo cáo
              </button>
            </div>
          )}
        </header>
        <section className="page">{children}</section>
      </main>
      <div className={`support-chat ${chatOpen ? 'open' : ''}`}>
        {chatOpen && (
          <section className="chat-panel">
            <header>
              <div className="chat-agent">
                <span>
                  <Bot />
                </span>
                <p>
                  <b>Circlo Support</b>
                  <small>
                    <i></i> Đang trực tuyến
                  </small>
                </p>
              </div>
              <button onClick={() => setChatOpen(false)}>
                <X />
              </button>
            </header>
            <div className="chat-body">
              <div className="chat-time">Hôm nay</div>
              <div className="bot-message">
                Xin chào {adminName} 👋 Mình có thể giúp bạn tìm chức năng hoặc xử lý tác vụ quản
                trị.
              </div>
              <div className="quick-replies">
                <button
                  onClick={() => {
                    setPage('reports');
                    setChatOpen(false);
                  }}
                >
                  Báo cáo chờ xử lý
                </button>
                <button
                  onClick={() => {
                    setPage('users');
                    setChatOpen(false);
                  }}
                >
                  Tìm người dùng
                </button>
              </div>
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                setMessage('');
              }}
            >
              <input
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Nhập câu hỏi..."
              />
              <button disabled={!message.trim()}>
                <Send />
              </button>
            </form>
          </section>
        )}
        <button
          className="chat-bubble"
          onClick={() => setChatOpen(!chatOpen)}
          aria-label="Mở hỗ trợ"
        >
          {chatOpen ? <X /> : <MessageCircle />}
          {!chatOpen && <span>1</span>}
        </button>
      </div>
      {sidebar && <div className="shade" onClick={() => setSidebar(false)} />}
    </div>
  );
}
