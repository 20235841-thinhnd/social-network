import { useState } from 'react';
import { Users, FileText, MessageSquare, Heart, Flag, UserX, ArrowUpRight } from 'lucide-react';
import {
  CalendarDays,
  FileSpreadsheet,
  FileText as PdfIcon,
  Search,
  SlidersHorizontal,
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
} from 'recharts';
import Badge from '../../shared/components/Badge';
import { growthData } from '../../shared/data/mockData';
import { exportDashboardExcel, exportDashboardPdf } from '../../shared/services/exportService';
import Pagination from '../../shared/components/Pagination';
export default function DashboardPage({ data, onOpen }) {
  const [period, setPeriod] = useState('7 ngày');
  const [query, setQuery] = useState('');
  const [activityQuery, setActivityQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState('Tất cả');
  const [activityPage, setActivityPage] = useState(1);
  const filteredLogs = data.logs.filter(
    log =>
      JSON.stringify(log).toLowerCase().includes(activityQuery.toLowerCase()) &&
      (activityFilter === 'Tất cả' || log.action === activityFilter)
  );
  const cards = [
    [Users, 'Người dùng', '24.892', '+12.5%'],
    [FileText, 'Bài viết', '128.430', '+8.2%'],
    [MessageSquare, 'Bình luận', '642.108', '+16.4%'],
    [Heart, 'Lượt thích', '2.4M', '+21.8%'],
    [Flag, 'Chờ xử lý', data.reports.filter(x => x.status === 'Chờ xử lý').length, '-4.1%'],
    [UserX, 'Tài khoản khóa', data.users.filter(x => x.status.includes('khóa')).length, '+2'],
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
        <button className="all-data">
          <SlidersHorizontal /> Toàn bộ dữ liệu
        </button>
        <div className="tabs">
          {['Hôm nay', '7 ngày', '30 ngày'].map(item => (
            <button
              key={item}
              className={period === item ? 'active' : ''}
              onClick={() => setPeriod(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <button className="date-range">
          <CalendarDays /> 02/11 – 08/11/2026
        </button>
        <span className="toolbar-divider"></span>
        <button className="export-pdf" onClick={() => exportDashboardPdf(data)}>
          <PdfIcon /> PDF
        </button>
        <button className="export-excel" onClick={() => exportDashboardExcel(data)}>
          <FileSpreadsheet /> Excel
        </button>
      </div>
      <div className="stats">
        {cards
          .filter(([, name]) => name.toLowerCase().includes(query.toLowerCase()))
          .map(([Icon, name, value, change]) => (
            <article key={name}>
              <i>
                <Icon />
              </i>
              <div>
                <small>{name}</small>
                <h3>{value}</h3>
                <em>
                  <ArrowUpRight />
                  {change}
                </em>
              </div>
            </article>
          ))}
      </div>
      <div className="charts">
        <section className="card">
          <h3>Tăng trưởng cộng đồng</h3>
          <p>Người dùng và bài viết mới trong 7 ngày</p>
          <ResponsiveContainer width="100%" height={340}>
            <AreaChart data={growthData} margin={{ top: 15, right: 16, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="usersArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f6fdc" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#4f6fdc" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#edf0f4" vertical={false} />
              <XAxis
                dataKey="n"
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
              <Area
                type="monotone"
                dataKey="u"
                stroke="#4f6fdc"
                strokeWidth={2.5}
                fill="url(#usersArea)"
                activeDot={{ r: 5 }}
              />
              <Area
                type="monotone"
                dataKey="p"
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
              data={[
                { n: 'Chờ', v: 28 },
                { n: 'Đang xử lý', v: 17 },
                { n: 'Đã xử lý', v: 54 },
                { n: 'Từ chối', v: 11 },
              ]}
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
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#8a94a6' }} />
              <Tooltip />
              <Bar dataKey="v" radius={[8, 8, 3, 3]} maxBarSize={34}>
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
                {[...new Set(data.logs.map(log => log.action))].map(action => (
                  <option key={action}>{action}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {filteredLogs.slice((activityPage - 1) * 10, activityPage * 10).map((log, index) => (
          <div key={log.id} className={`recent-row tone-${index % 4}`} onClick={() => onOpen(log)}>
            <i>
              {log.admin
                .split(' ')
                .map(part => part[0])
                .slice(0, 2)
                .join('')}
            </i>
            <p>
              <b>{log.admin}</b> · {log.action.toLowerCase()} <strong>{log.target}</strong>
              <small>
                {log.detail} · {log.time}
              </small>
            </p>
            <Badge>{log.action}</Badge>
          </div>
        ))}
        <Pagination
          page={activityPage}
          total={filteredLogs.length}
          pageSize={10}
          onChange={setActivityPage}
        />
      </section>
    </>
  );
}
