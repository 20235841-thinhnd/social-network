import { useState } from 'react';
import { Search } from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';
export default function ActivityLogsPage({ data, onOpen }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const logs = data.logs.filter(x => JSON.stringify(x).toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <div className="title">
        <div>
          <h1>Nhật ký hoạt động</h1>
          <p>Theo dõi minh bạch tất cả thao tác quản trị viên.</p>
        </div>
      </div>
      <div className="toolbar">
        <div>
          <Search />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Tìm Admin, thao tác, đối tượng..."
          />
        </div>
      </div>
      <div className="card table activity-log-table">
        <table>
          <thead>
            <tr>
              <th>MÃ</th>
              <th>QUẢN TRỊ VIÊN</th>
              <th>THAO TÁC</th>
              <th>ĐỐI TƯỢNG</th>
              <th>CHI TIẾT</th>
              <th>THỜI GIAN</th>
            </tr>
          </thead>
          <tbody>
            {logs.slice((page - 1) * 8, page * 8).map(log => (
              <tr key={log.id} className="clickable-row log-row" onClick={() => onOpen(log)}>
                <td>
                  <b>{log.id}</b>
                </td>
                <td>{log.admin}</td>
                <td>
                  <Badge>{log.action}</Badge>
                </td>
                <td>{log.target}</td>
                <td>{log.detail}</td>
                <td>{log.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} total={logs.length} onChange={setPage} />
      </div>
    </>
  );
}
