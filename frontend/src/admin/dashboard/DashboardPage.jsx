import { useState } from 'react';
import {
  Users,
  FileText,
  MessageSquare,
  Heart,
  Flag,
  UserX,
  FileSpreadsheet,
  FileText as PdfIcon,
  Search,
  Filter,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  Legend,
} from 'recharts';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';
import { exportDashboardExcel, exportDashboardPdf } from '../../shared/services/exportService';
import { initials } from '../services/mappers';
import { useAdminLogs, useAdminStats } from '../services/useAdminData';
import { QueryState } from '../core/QueryState';
import { useAuth } from '../../user/hooks/useAuth';
import DetailModal from '../core/DetailModal';
import { logDetail } from '../core/details';

const number = value => (value ?? 0).toLocaleString('vi-VN');

export default function DashboardPage({ notify }) {
  const [detail, setDetail] = useState(null);
  const { user } = useAuth();
  const exportPdf = () =>
    exportDashboardPdf(exportRows, { author: user?.name }).catch(error =>
      notify?.(error.message || 'Không xuất được PDF', 'error')
    );
  const [query, setQuery] = useState('');
  const [activityQuery, setActivityQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState('Tất cả');
  const [activityPage, setActivityPage] = useState(1);
  const [days, setDays] = useState(7);
  const statsQuery = useAdminStats(days);
  const logsQuery = useAdminLogs();
  const stats = statsQuery.data;
  const byStatus = stats?.reportsByStatus ?? {};
  const logs = logsQuery.data ?? [];

  const filteredLogs = logs.filter(
    log =>
      JSON.stringify(log).toLowerCase().includes(activityQuery.toLowerCase()) &&
      (activityFilter === 'Tất cả' || log.action === activityFilter)
  );
  const cards = [
    [Users, 'Người dùng', stats?.usersCount],
    [FileText, 'Bài viết', stats?.postsCount],
    [MessageSquare, 'Bình luận', stats?.commentsCount],
    [Heart, 'Lượt thích', stats?.likesCount],
    [Flag, 'Báo cáo chờ xử lý', stats?.pendingReportsCount],
    [UserX, 'Tài khoản bị khóa', stats?.lockedUsersCount],
  ];
  const reportChart = [
    { n: 'Chờ', v: byStatus.PENDING || 0 },
    { n: 'Đang xử lý', v: byStatus.IN_REVIEW || 0 },
    { n: 'Đã xử lý', v: byStatus.RESOLVED || 0 },
    { n: 'Từ chối', v: byStatus.REJECTED || 0 },
  ];
  const exportRows = [
    ...cards.map(([, label, value]) => [label, value ?? 0]),
    ['Tài khoản bị cảnh báo', stats?.warningUsersCount ?? 0],
    ['Bài viết bị ẩn', stats?.hiddenPostsCount ?? 0],
    ['Bình luận bị ẩn', stats?.hiddenCommentsCount ?? 0],
    ['Tổng báo cáo', reportChart.reduce((sum, item) => sum + item.v, 0)],
    [`Người dùng mới (${days} ngày)`, stats?.newUsersInRange ?? 0],
    [`Bài viết mới (${days} ngày)`, stats?.newPostsInRange ?? 0],
  ];

  return (
    <>
      <div className="dashboard-toolbar">
        <label>
          <Search />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Tìm trong thống kê..."
          />
        </label>
        <div className="tabs">
          {[
            [7, '7 ngày'],
            [30, '30 ngày'],
          ].map(([value, label]) => (
            <button
              key={value}
              className={days === value ? 'active' : ''}
              onClick={() => setDays(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="toolbar-divider"></span>
        <button className="export-pdf" disabled={!stats} onClick={exportPdf}>
          <PdfIcon /> PDF
        </button>
        <button
          className="export-excel"
          disabled={!stats}
          onClick={() => exportDashboardExcel(exportRows)}
        >
          <FileSpreadsheet /> Excel
        </button>
      </div>
      {statsQuery.isError ? (
        <QueryState query={statsQuery} />
      ) : (
        <div className="stats">
          {cards
            .filter(([, name]) => name.toLowerCase().includes(query.toLowerCase()))
            .map(([Icon, name, value]) => (
              <article key={name}>
                <i>
                  <Icon />
                </i>
                <div>
                  <small>{name}</small>
                  <h3>{statsQuery.isPending ? '…' : number(value)}</h3>
                </div>
              </article>
            ))}
        </div>
      )}
      <div className="charts">
        <section className="card">
          <h3>Tăng trưởng cộng đồng</h3>
          <p>Người dùng và bài viết mới trong {days} ngày</p>
          <ResponsiveContainer width="100%" height={340}>
            <AreaChart
              data={stats?.growth ?? []}
              margin={{ top: 15, right: 16, left: -10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="usersArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f6fdc" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#4f6fdc" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#edf0f4" vertical={false} />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#8a94a6' }}
              />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8a94a6' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #e4e8ef',
                  boxShadow: '0 10px 30px #1f293712',
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area
                type="monotone"
                dataKey="users"
                name="Người dùng mới"
                stroke="#4f6fdc"
                strokeWidth={2.5}
                fill="url(#usersArea)"
                activeDot={{ r: 5 }}
              />
              <Area
                type="monotone"
                dataKey="posts"
                name="Bài viết mới"
                stroke="#35a68b"
                strokeWidth={2.5}
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </section>
        <section className="card">
          <h3>Trạng thái báo cáo</h3>
          <p>Phân bổ báo cáo hiện tại</p>
          <ResponsiveContainer width="100%" height={340}>
            <BarChart
              data={reportChart}
              margin={{ top: 18, right: 12, left: -12, bottom: 2 }}
              barCategoryGap="30%"
            >
              <CartesianGrid stroke="#edf0f4" vertical={false} />
              <XAxis
                dataKey="n"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 9, fill: '#8a94a6' }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 9, fill: '#8a94a6' }}
              />
              <Tooltip />
              <Bar dataKey="v" name="Số báo cáo" radius={[8, 8, 3, 3]} maxBarSize={34}>
                {['#e5a83a', '#4f7bd9', '#39a77e', '#d16272'].map(color => (
                  <Cell key={color} fill={color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>
      <section className="card recent">
        <div className="recent-header">
          <div>
            <h3>Hoạt động gần đây</h3>
            <p>{filteredLogs.length} hoạt động được ghi nhận</p>
          </div>
          <div className="recent-filters">
            <label>
              <Search />
              <input
                value={activityQuery}
                onChange={event => {
                  setActivityQuery(event.target.value);
                  setActivityPage(1);
                }}
                placeholder="Tìm hoạt động..."
              />
            </label>
            <label>
              <Filter />
              <select
                value={activityFilter}
                onChange={event => {
                  setActivityFilter(event.target.value);
                  setActivityPage(1);
                }}
              >
                <option>Tất cả</option>
                {[...new Set(logs.map(log => log.action))].map(action => (
                  <option key={action}>{action}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <QueryState query={logsQuery}>
          {filteredLogs.slice((activityPage - 1) * 10, activityPage * 10).map((log, index) => (
            <div
              key={log.id}
              className={`recent-row tone-${index % 4}`}
              onClick={() => setDetail(log)}
            >
              <i>{initials(log.admin)}</i>
              <p>
                <b>{log.admin}</b> · {log.action.toLowerCase()} <strong>{log.target}</strong>
                <small className="adm-ellipsis" title={log.detail}>
                  {log.detail} · {log.time}
                </small>
              </p>
              <Badge>{log.action}</Badge>
            </div>
          ))}
          {!filteredLogs.length && <p className="empty">Chưa có hoạt động nào.</p>}
          <Pagination
            page={activityPage}
            total={filteredLogs.length}
            pageSize={10}
            onChange={setActivityPage}
          />
        </QueryState>
      </section>
      {detail && <DetailModal {...logDetail(detail)} onClose={() => setDetail(null)} />}
    </>
  );
}
