import { useEffect, useState } from 'react';
import { Search, Lock, Unlock, ShieldCheck, ShieldOff, ShieldAlert } from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';
import { adminApi } from '../services/adminApi';
import { askStatusReason, mapUser, USER_ROLE, USER_STATUS } from '../services/mappers';
import { useAdminAction, useAdminUsers } from '../services/useAdminData';
import { QueryState } from './QueryState';
import DetailModal, { ActionButton, RowActions } from './DetailModal';
import { userDetail } from './details';
import { useAuth } from '../../user/hooks/useAuth';

const PAGE_SIZE = 8;
const metadata = {
  users: ['Danh sách người dùng', 'Quản lý tài khoản, hồ sơ và hành vi trong cộng đồng.'],
  roles: ['Vai trò & phân quyền', 'Quản lý quyền truy cập Admin an toàn.'],
};

// Bảng người dùng dùng chung cho trang "Người dùng" (khóa / cảnh báo) và "Vai trò & quyền".
// Bấm vào một dòng để xem chi tiết; thao tác có ở cả bảng và cửa sổ chi tiết.
export default function ManagementPage({ type, notify }) {
  const { user: me } = useAuth();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);

  // Debounce ô tìm kiếm để không gọi API mỗi lần gõ phím.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const params =
    type === 'roles'
      ? { page, limit: PAGE_SIZE, q: search, role: filter }
      : { page, limit: PAGE_SIZE, q: search, status: filter };
  const usersQuery = useAdminUsers(params);
  const rows = usersQuery.data?.users ?? [];
  const total = usersQuery.data?.total ?? 0;

  // Sau khi thao tác, cập nhật luôn cửa sổ chi tiết đang mở.
  const refreshDetail = result =>
    setDetail(current =>
      current && result.user && current.id === result.user.id ? mapUser(result.user) : current
    );
  const statusAction = useAdminAction(
    ({ row, status, reason }) => adminApi.setUserStatus(row.id, status, reason),
    { notify, success: result => result.message, onSuccess: refreshDetail }
  );
  const roleAction = useAdminAction(({ row, role }) => adminApi.setUserRole(row.id, role), {
    notify,
    success: result => result.message,
    onSuccess: refreshDetail,
  });
  const busy = statusAction.isPending || roleAction.isPending;

  const changeStatus = (row, status) => {
    const reason = askStatusReason(status, row.name);
    if (reason !== null) statusAction.mutate({ row, status, reason });
  };
  const toggleRole = row => {
    const role = row.roleCode === 'ADMIN' ? 'USER' : 'ADMIN';
    if (!confirm(`Đổi quyền của ${row.name} thành ${USER_ROLE[role]}?`)) return;
    roleAction.mutate({ row, role });
  };

  const statusButtons = row =>
    row.statusCode === 'LOCKED' ? (
      <ActionButton
        icon={Unlock}
        label="Mở khóa"
        tone="success"
        disabled={busy}
        onClick={() => changeStatus(row, 'ACTIVE')}
      />
    ) : (
      <>
        {row.statusCode === 'ACTIVE' && (
          <ActionButton
            icon={ShieldAlert}
            label="Cảnh báo"
            tone="warning"
            disabled={busy}
            onClick={() => changeStatus(row, 'WARNING')}
          />
        )}
        <ActionButton
          icon={Lock}
          label="Khóa"
          tone="danger"
          disabled={busy}
          onClick={() => changeStatus(row, 'LOCKED')}
        />
      </>
    );
  const roleButton = row =>
    row.roleCode === 'ADMIN' ? (
      <ActionButton
        icon={ShieldOff}
        label="Hạ về User"
        tone="warning"
        disabled={busy}
        onClick={() => toggleRole(row)}
      />
    ) : (
      <ActionButton
        icon={ShieldCheck}
        label="Cấp quyền Admin"
        tone="primary"
        disabled={busy}
        onClick={() => toggleRole(row)}
      />
    );
  const isMe = row => row.id === me?.id;
  const canChangeStatus = row => !isMe(row) && row.roleCode !== 'ADMIN';

  const filterOptions = type === 'roles' ? USER_ROLE : USER_STATUS;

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
            placeholder="Tìm tên, username hoặc email..."
          />
        </div>
        <select
          value={filter}
          onChange={e => {
            setFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">{type === 'roles' ? 'Tất cả vai trò' : 'Tất cả trạng thái'}</option>
          {Object.entries(filterOptions).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="card table adm-table">
        <div className="adm-table-heading">
          <div>
            <h2>{type === 'roles' ? 'Danh sách phân quyền' : 'Danh sách người dùng'}</h2>
            <p>
              {total} tài khoản
              {search || filter ? ' phù hợp với bộ lọc hiện tại' : ' trong hệ thống'}
            </p>
          </div>
          <span>Bấm vào một dòng để xem chi tiết</span>
        </div>
        <QueryState query={usersQuery}>
          <table>
            <colgroup>
              <col style={{ width: '34%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '26%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>NGƯỜI DÙNG</th>
                <th>VAI TRÒ</th>
                <th>THAM GIA / ĐĂNG NHẬP CUỐI</th>
                <th>TRẠNG THÁI</th>
                <th style={{ textAlign: 'right' }}>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.id} onClick={() => setDetail(row)} className="clickable-row">
                  <td>
                    <div className="user">
                      <i>{row.avatar}</i>
                      <p style={{ minWidth: 0 }}>
                        <b className="adm-ellipsis">
                          {row.name}
                          {isMe(row) && ' (bạn)'}
                        </b>
                        <small className="adm-ellipsis">
                          {row.email} · @{row.username}
                        </small>
                      </p>
                    </div>
                  </td>
                  <td>{row.role}</td>
                  <td>
                    <span className="adm-nowrap">{row.joined}</span>
                    <div className="adm-cell-sub adm-nowrap">{row.lastLogin}</div>
                  </td>
                  <td>
                    <Badge>{row.status}</Badge>
                  </td>
                  <td>
                    <RowActions>
                      {isMe(row) ? (
                        <span className="adm-muted">Tài khoản của bạn</span>
                      ) : type === 'roles' ? (
                        roleButton(row)
                      ) : canChangeStatus(row) ? (
                        statusButtons(row)
                      ) : (
                        <span className="adm-muted">Quản trị viên</span>
                      )}
                    </RowActions>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="empty">Không tìm thấy dữ liệu phù hợp.</p>}
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} onChange={setPage} />
        </QueryState>
      </div>
      {detail && (
        <DetailModal
          {...userDetail(detail)}
          onClose={() => setDetail(null)}
          actions={
            isMe(detail) ? (
              <span className="adm-muted">Không thể thao tác trên tài khoản của chính bạn</span>
            ) : (
              <>
                {canChangeStatus(detail) && statusButtons(detail)}
                {roleButton(detail)}
              </>
            )
          }
        />
      )}
    </>
  );
}
