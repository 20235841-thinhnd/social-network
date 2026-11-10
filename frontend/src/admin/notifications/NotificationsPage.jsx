import { useState } from 'react';
import { Send, Search } from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';
export default function NotificationsPage({ data, setData, onOpen }) {
  const [title, setTitle] = useState(''),
    [content, setContent] = useState(''),
    [audience, setAudience] = useState('Toàn hệ thống'),
    [query, setQuery] = useState(''),
    [typeFilter, setTypeFilter] = useState('Tất cả'),
    [page, setPage] = useState(1);
  const visibleNotifications = data.notifications.filter(
    item =>
      JSON.stringify(item).toLowerCase().includes(query.toLowerCase()) &&
      (typeFilter === 'Tất cả' || item.type === typeFilter)
  );
  const submit = e => {
    e.preventDefault();
    if (!title || !content) return;
    setData(current => ({
      ...current,
      notifications: [
        { id: Date.now(), title, content, time: 'Vừa xong', read: true, type: audience },
        ...current.notifications,
      ],
    }));
    setTitle('');
    setContent('');
  };
  return (
    <>
      <div className="title">
        <div>
          <h1>Trung tâm thông báo</h1>
          <p>Tạo thông báo, cảnh báo và theo dõi lịch sử gửi.</p>
        </div>
      </div>
      <div className="notify">
        <form className="card compose" onSubmit={submit}>
          <h3>Tạo thông báo mới</h3>
          <label>Đối tượng nhận</label>
          <select value={audience} onChange={e => setAudience(e.target.value)}>
            <option>Toàn hệ thống</option>
            <option>Một người dùng</option>
            <option>Nhóm vi phạm</option>
          </select>
          <label>Tiêu đề</label>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Tiêu đề thông báo"
          />
          <label>Nội dung</label>
          <textarea
            rows="6"
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="Nhập nội dung..."
          />
          <button className="primary">
            <Send /> Gửi thông báo
          </button>
        </form>
        <section className="card history">
          <div className="history-heading">
            <div>
              <h3>Lịch sử thông báo</h3>
              <p>{visibleNotifications.length} bản ghi</p>
            </div>
          </div>
          <div className="notification-stats">
            <span>
              <b>{data.notifications.length}</b>Tổng
            </span>
            <span>
              <b>{data.notifications.filter(item => !item.read).length}</b>Chưa đọc
            </span>
            <span>
              <b>{data.notifications.filter(item => item.type === 'Cảnh báo').length}</b>Cảnh báo
            </span>
          </div>
          <div className="inline-filter">
            <label>
              <Search />
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Tìm thông báo..."
              />
            </label>
            <select value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
              <option>Tất cả</option>
              <option>Cảnh báo</option>
              <option>Hệ thống</option>
              <option>Kết quả</option>
            </select>
          </div>
          <div className="notification-list">
            {visibleNotifications.slice((page - 1) * 8, page * 8).map(item => (
              <div
                key={item.id}
                className={!item.read ? 'new clickable-record' : 'clickable-record'}
                onClick={() => onOpen(item)}
              >
                <i></i>
                <p>
                  <b>{item.title}</b>
                  <span>{item.content}</span>
                  <small>{item.time}</small>
                </p>
                <Badge>{item.type}</Badge>
              </div>
            ))}
          </div>
          <Pagination page={page} total={visibleNotifications.length} onChange={setPage} />
        </section>
      </div>
    </>
  );
}
