import { useState } from 'react';
import { Search, Lock, Unlock, Trash2, ShieldCheck } from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';
const metadata = {
  users: ['Danh sách người dùng', 'Quản lý tài khoản, hồ sơ và hành vi trong cộng đồng.'],
  roles: ['Vai trò & phân quyền', 'Quản lý quyền truy cập Admin an toàn.'],
  posts: ['Danh sách bài viết', 'Kiểm duyệt nội dung và theo dõi tương tác bài viết.'],
  comments: ['Danh sách bình luận', 'Phát hiện spam và xử lý bình luận vi phạm.'],
  messages: ['Báo cáo tin nhắn', 'Chỉ xem bằng chứng tin nhắn do người dùng cung cấp.'],
};
export default function ManagementPage({ type, data, setData, onOpen }) {
  let rows =
    type === 'users' || type === 'roles'
      ? data.users
      : type === 'posts'
        ? data.posts
        : type === 'comments'
          ? data.comments
          : data.reports.filter(x => x.type === 'Tin nhắn');
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('Tất cả'),
    [page, setPage] = useState(1);
  rows = rows.filter(
    x =>
      JSON.stringify(x).toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'Tất cả' || x.status === filter)
  );
  const update = (row, role = false) => {
    const key = type === 'roles' ? 'users' : type === 'messages' ? 'reports' : type;
    const changes =
      key === 'users'
        ? role
          ? { role: row.role === 'Admin' ? 'User' : 'Admin' }
          : { status: row.status === 'Tạm khóa' ? 'Hoạt động' : 'Tạm khóa' }
        : { status: row.status === 'Đã ẩn' ? 'Hiển thị' : 'Đã ẩn' };
    setData(current => ({
      ...current,
      [key]: current[key].map(item => (item.id === row.id ? { ...item, ...changes } : item)),
      logs: [
        {
          id: 'LOG-' + Date.now(),
          admin: 'Maya Chen',
          action: role ? 'Phân quyền' : 'Kiểm duyệt',
          target: row.id,
          detail: 'Thao tác từ trang quản trị',
          time: new Date().toLocaleString('vi-VN'),
        },
        ...current.logs,
      ],
    }));
  };
  const remove = row => {
    if (!confirm('Xóa đối tượng này?')) return;
    const key = type === 'roles' ? 'users' : type === 'messages' ? 'reports' : type;
    setData(current => ({ ...current, [key]: current[key].filter(item => item.id !== row.id) }));
  };
  return (
    <>
      <div className="title">
        <div>
          <h1>{metadata[type][0]}</h1>
          <p>{metadata[type][1]}</p>
        </div>
      </div>
      <div className="toolbar">
        <div>
          <Search />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Tìm tên, email, ID hoặc nội dung..."
          />
        </div>
        <select value={filter} onChange={e => setFilter(e.target.value)}>
          <option>Tất cả</option>
          <option>Hoạt động</option>
          <option>Tạm khóa</option>
          <option>Hiển thị</option>
          <option>Bị báo cáo</option>
          <option>Đã ẩn</option>
        </select>
        <select>
          <option>Mới nhất</option>
          <option>Tên A-Z</option>
          <option>Cũ nhất</option>
        </select>
      </div>
      <div className="card table">
        <table>
          <thead>
            <tr>
              <th>ĐỐI TƯỢNG</th>
              <th>THÔNG TIN</th>
              <th>CHI TIẾT</th>
              <th>TRẠNG THÁI</th>
              <th>THAO TÁC</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice((page - 1) * 8, page * 8).map(row => (
              <tr key={row.id} onClick={() => onOpen(row)} className="clickable-row">
                <td>
                  {row.avatar ? (
                    <div className="user">
                      <i>{row.avatar}</i>
                      <p>
                        <b>{row.name}</b>
                        <small>
                          {row.email} · {row.id}
                        </small>
                      </p>
                    </div>
                  ) : (
                    <div className="content">
                      <b>{row.id}</b>
                      <p>{row.content || row.reason}</p>
                    </div>
                  )}
                </td>
                <td>{row.author || row.role || row.reporter}</td>
                <td>{row.joined || row.date || row.target}</td>
                <td>
                  <Badge>{row.status}</Badge>
                </td>
                <td>
                  <div className="actions" onClick={event => event.stopPropagation()}>
                    <button onClick={() => update(row)}>
                      {row.status === 'Tạm khóa' || row.status === 'Đã ẩn' ? <Unlock /> : <Lock />}
                    </button>
                    {type === 'roles' && (
                      <button onClick={() => update(row, true)}>
                        <ShieldCheck />
                      </button>
                    )}
                    <button className="danger" onClick={() => remove(row)}>
                      <Trash2 />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="empty">Không tìm thấy dữ liệu phù hợp.</p>}
        <Pagination page={page} total={rows.length} onChange={setPage} />
      </div>
    </>
  );
}
