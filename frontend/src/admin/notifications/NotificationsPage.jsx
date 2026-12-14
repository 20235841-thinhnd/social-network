import { useState } from 'react';
import { Send, Search } from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';
import { adminApi } from '../services/adminApi';
import { BROADCAST_AUDIENCE } from '../services/mappers';
import { useAdminAction, useAdminBroadcasts } from '../services/useAdminData';
import { QueryState } from '../core/QueryState';
import DetailModal from '../core/DetailModal';
import { broadcastDetail } from '../core/details';

const EMPTY = { title: '', content: '', audience: 'ALL', user: '', type: 'SYSTEM' };

export default function NotificationsPage({ notify }) {
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const historyQuery = useAdminBroadcasts();
  const history = historyQuery.data ?? [];
  const visible = history.filter(
    item =>
      JSON.stringify(item).toLowerCase().includes(query.toLowerCase()) &&
      (!typeFilter || item.type === typeFilter)
  );
  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

  const broadcast = useAdminAction(adminApi.broadcast, {
    notify,
    success: result => result.message,
    onSuccess: () => setForm(EMPTY),
  });
  const submit = e => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim())
      return notify('Vui lòng nhập đủ tiêu đề và nội dung.', 'error');
    if (form.audience === 'USER' && !form.user.trim())
      return notify('Vui lòng nhập username hoặc email người nhận.', 'error');
    broadcast.mutate({ ...form, title: form.title.trim(), content: form.content.trim() });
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
          <select value={form.audience} onChange={set('audience')}>
            {Object.entries(BROADCAST_AUDIENCE).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          {form.audience === 'USER' && (
            <>
              <label>Username hoặc email</label>
              <input value={form.user} onChange={set('user')} placeholder="vd: @baoan" />
            </>
          )}
          <label>Loại thông báo</label>
          <select value={form.type} onChange={set('type')}>
            <option value="SYSTEM">Hệ thống</option>
            <option value="WARNING">Cảnh báo</option>
          </select>
          <label>Tiêu đề</label>
          <input
            value={form.title}
            onChange={set('title')}
            placeholder="Tiêu đề thông báo"
            maxLength={150}
          />
          <label>Nội dung</label>
          <textarea
            rows="6"
            value={form.content}
            onChange={set('content')}
            placeholder="Nhập nội dung..."
            maxLength={2000}
          />
          <button className="primary" disabled={broadcast.isPending}>
            <Send /> {broadcast.isPending ? 'Đang gửi...' : 'Gửi thông báo'}
          </button>
        </form>
        <section className="card history">
          <div className="history-heading">
            <div>
              <h3>Lịch sử thông báo</h3>
              <p>{visible.length} bản ghi</p>
            </div>
          </div>
          <div className="notification-stats">
            <span>
              <b>{history.length}</b>Đã phát
            </span>
            <span>
              <b>{history.reduce((sum, item) => sum + item.recipients, 0)}</b>Lượt nhận
            </span>
            <span>
              <b>{history.filter(item => item.type === 'Cảnh báo').length}</b>Cảnh báo
            </span>
          </div>
          <div className="inline-filter">
            <label>
              <Search />
              <input
                value={query}
                onChange={event => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Tìm thông báo..."
              />
            </label>
            <select
              value={typeFilter}
              onChange={event => {
                setTypeFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả</option>
              <option>Hệ thống</option>
              <option>Cảnh báo</option>
            </select>
          </div>
          <QueryState query={historyQuery}>
            <div className="notification-list">
              {visible.slice((page - 1) * 8, page * 8).map(item => (
                <div key={item.id} className="clickable-record" onClick={() => setDetail(item)}>
                  <i></i>
                  <p>
                    <b>{item.title}</b>
                    <span className="adm-clamp-2">{item.content}</span>
                    <small>
                      {item.time} · {item.audience} · đã đọc {item.read}/{item.recipients}
                    </small>
                  </p>
                  <Badge>{item.type}</Badge>
                </div>
              ))}
              {!visible.length && <p className="empty">Chưa phát thông báo nào.</p>}
            </div>
            <Pagination page={page} total={visible.length} onChange={setPage} />
          </QueryState>
        </section>
      </div>
      {detail && <DetailModal {...broadcastDetail(detail)} onClose={() => setDetail(null)} />}
    </>
  );
}
