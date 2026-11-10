import { useState } from 'react';
import { Search, Check, X, Clock3, CircleDot, CheckCircle2, Ban, Flag } from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';

export default function ReportsPage({ data, setData, onOpen }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Tất cả');
  const [typeFilter, setTypeFilter] = useState('Tất cả');
  const [page, setPage] = useState(1);
  const rows = data.reports.filter(
    item =>
      JSON.stringify(item).toLowerCase().includes(query.toLowerCase()) &&
      (statusFilter === 'Tất cả' || item.status === statusFilter) &&
      (typeFilter === 'Tất cả' || item.type === typeFilter)
  );
  const updateStatus = (report, status) =>
    setData(current => ({
      ...current,
      reports: current.reports.map(item => (item.id === report.id ? { ...item, status } : item)),
      logs: [
        {
          id: `LOG-${Date.now()}`,
          admin: 'Maya Chen',
          action: 'Xử lý báo cáo',
          target: report.id,
          detail: status,
          time: new Date().toLocaleString('vi-VN'),
        },
        ...current.logs,
      ],
    }));
  const summaries = [
    ['Chờ xử lý', data.reports.filter(item => item.status === 'Chờ xử lý').length, Clock3, 'amber'],
    [
      'Đang xử lý',
      data.reports.filter(item => item.status === 'Đang xử lý').length,
      CircleDot,
      'blue',
    ],
    [
      'Đã xử lý',
      data.reports.filter(item => item.status === 'Đã xử lý').length,
      CheckCircle2,
      'green',
    ],
    ['Từ chối', data.reports.filter(item => item.status === 'Từ chối').length, Ban, 'slate'],
  ];
  return (
    <>
      <div className="report-summary-grid">
        {summaries.map(([label, value, Icon, tone]) => (
          <article key={label} className={tone}>
            <span>
              <Icon />
            </span>
            <div>
              <small>{label}</small>
              <b>{value}</b>
            </div>
          </article>
        ))}
      </div>
      <div className="toolbar report-toolbar">
        <div>
          <Search />
          <input
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Tìm mã, người báo cáo hoặc đối tượng..."
          />
        </div>
        <select value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
          <option value="Tất cả">Tất cả loại</option>
          <option>Bài viết</option>
          <option>Bình luận</option>
          <option>Tài khoản</option>
          <option>Tin nhắn</option>
        </select>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="Tất cả">Tất cả trạng thái</option>
          <option>Chờ xử lý</option>
          <option>Đang xử lý</option>
          <option>Đã xử lý</option>
          <option>Từ chối</option>
        </select>
      </div>
      <section className="card report-list">
        <header>
          <div>
            <Flag />
            <span>
              <b>Danh sách báo cáo</b>
              <small>{rows.length} bản ghi phù hợp</small>
            </span>
          </div>
        </header>
        {rows.slice((page - 1) * 8, page * 8).map(report => (
          <article key={report.id} onClick={() => onOpen(report)}>
            <div className="report-id">
              <span>{report.id}</span>
              <Badge>{report.type}</Badge>
            </div>
            <div className="report-main">
              <b>{report.reason}</b>
              <small>
                Đối tượng <strong>{report.target}</strong> · bởi {report.reporter}
              </small>
            </div>
            <div className="report-date">{report.date}</div>
            <Badge>{report.status}</Badge>
            <div className="report-row-actions" onClick={event => event.stopPropagation()}>
              {report.status !== 'Đã xử lý' && (
                <>
                  <button
                    className="reject-action"
                    title="Từ chối"
                    onClick={() => updateStatus(report, 'Từ chối')}
                  >
                    <X />
                  </button>
                  <button
                    className="accept-action"
                    title="Chấp nhận"
                    onClick={() => updateStatus(report, 'Đã xử lý')}
                  >
                    <Check />
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
        {!rows.length && <div className="empty">Không có báo cáo phù hợp với bộ lọc.</div>}
        <Pagination page={page} total={rows.length} onChange={setPage} />
      </section>
    </>
  );
}
