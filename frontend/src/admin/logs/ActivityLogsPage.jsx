import { useState } from 'react';
import { Search } from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';
import { useAdminLogs } from '../services/useAdminData';
import { QueryState } from '../core/QueryState';
import DetailModal from '../core/DetailModal';
import { logDetail, logTarget, shortId } from '../core/details';

// Nhật ký thao tác của quản trị viên. Bấm vào một dòng để xem toàn bộ chi tiết.
export default function ActivityLogsPage() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const logsQuery = useAdminLogs();
  const logs = (logsQuery.data ?? []).filter(x =>
    JSON.stringify(x).toLowerCase().includes(query.toLowerCase())
  );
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
            onChange={e => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm Admin, thao tác, đối tượng..."
          />
        </div>
      </div>
      <div className="card table activity-log-table adm-table">
        <QueryState query={logsQuery}>
          <table>
            <colgroup>
              <col style={{ width: '9%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '17%' }} />
              <col style={{ width: '17%' }} />
              <col style={{ width: '30%' }} />
              <col style={{ width: '12%' }} />
            </colgroup>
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
              {logs.slice((page - 1) * 8, page * 8).map(log => {
                const target = logTarget(log);
                return (
                  <tr key={log.id} className="clickable-row log-row" onClick={() => setDetail(log)}>
                    <td>
                      <b title={log.id}>{shortId(log.id)}</b>
                    </td>
                    <td>
                      <span className="adm-ellipsis" title={log.admin}>
                        {log.admin}
                      </span>
                    </td>
                    <td>
                      <Badge>{log.action}</Badge>
                    </td>
                    <td>
                      <span className="adm-target" title={log.target}>
                        <em>{target.type}</em>
                        <span className="adm-ellipsis">{target.value}</span>
                      </span>
                    </td>
                    <td>
                      <span className="adm-clamp-2" title={log.detail}>
                        {log.detail}
                      </span>
                    </td>
                    <td className="adm-nowrap">{log.time}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!logs.length && <p className="empty">Chưa có nhật ký phù hợp.</p>}
          <Pagination page={page} total={logs.length} onChange={setPage} />
        </QueryState>
      </div>
      {detail && <DetailModal {...logDetail(detail)} onClose={() => setDetail(null)} />}
    </>
  );
}
