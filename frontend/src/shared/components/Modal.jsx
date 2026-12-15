import { X, CircleUserRound, ShieldAlert, LockKeyhole } from 'lucide-react';
export default function Modal({ title, item, onClose, onUserAction, children }) {
  return (
    <div className="modal-bg" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <header>
          <h3>{title}</h3>
          <button onClick={onClose}>
            <X />
          </button>
        </header>
        {children || (
          <>
            <div className="detail-summary">
              <span>
                <CircleUserRound />
              </span>
              <div>
                <small>MÃ BẢN GHI</small>
                <h3>{item.id || item.title}</h3>
                <p>
                  {item.name || item.author || item.reporter || item.type || 'Thông tin hệ thống'}
                </p>
              </div>
            </div>
            <div className="details">
              {Object.entries(item).map(([key, value]) => (
                <p key={key}>
                  <span>{key}</span>
                  <b>{String(value)}</b>
                </p>
              ))}
            </div>
            <footer className="detail-footer">
              {item.email && (
                <div className="detail-actions">
                  <button
                    className="warning-detail"
                    onClick={() => onUserAction?.('warning', item)}
                  >
                    <ShieldAlert />
                    Gửi cảnh báo
                  </button>
                  <button
                    className="lock-detail"
                    onClick={() =>
                      onUserAction?.(item.status === 'Tạm khóa' ? 'unlock' : 'lock', item)
                    }
                  >
                    <LockKeyhole />
                    {item.status === 'Tạm khóa' ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                  </button>
                </div>
              )}
              <button onClick={onClose}>Đóng</button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
