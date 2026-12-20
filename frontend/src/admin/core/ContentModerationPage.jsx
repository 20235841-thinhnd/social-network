import { useEffect, useState } from 'react';
import { Search, EyeOff, RotateCcw, Heart, MessageSquare, Flag, ShieldAlert } from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Pagination from '../../shared/components/Pagination';
import { adminApi } from '../services/adminApi';
import { CONTENT_STATUS, mapComment, mapPost } from '../services/mappers';
import { useAdminAction, useAdminComments, useAdminPosts } from '../services/useAdminData';
import { QueryState } from './QueryState';
import DetailModal, { ActionButton, RowActions } from './DetailModal';
import { commentDetail, postDetail } from './details';

const PAGE_SIZE = 8;
const CONFIG = {
  posts: {
    title: 'Danh sách bài viết',
    description: 'Kiểm duyệt nội dung và theo dõi tương tác bài viết.',
    label: 'bài viết',
    useList: useAdminPosts,
    setStatus: adminApi.setPostStatus,
    fromResult: result => mapPost(result.post),
    detail: postDetail,
  },
  comments: {
    title: 'Danh sách bình luận',
    description: 'Kiểm duyệt bình luận và phản hồi.',
    label: 'bình luận',
    useList: useAdminComments,
    setStatus: adminApi.setCommentStatus,
    fromResult: result => mapComment(result.comment),
    detail: commentDetail,
  },
};

// Bảng kiểm duyệt dùng chung cho Bài viết và Bình luận: tìm kiếm, lọc trạng thái, ẩn / hiện lại.
// Bấm vào một dòng để xem toàn bộ nội dung.
export default function ContentModerationPage({ type, notify }) {
  const config = CONFIG[type];
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [aiOnly, setAiOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const listQuery = config.useList({
    page,
    limit: PAGE_SIZE,
    q: search,
    status,
    aiFlagged: aiOnly || undefined,
  });
  const rows = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;

  const moderate = useAdminAction(
    ({ row, status: next, reason }) => config.setStatus(row.id, next, reason),
    {
      notify,
      success: result => result.message,
      onSuccess: result => {
        const updated = config.fromResult(result);
        setDetail(current => (current && current.id === updated.id ? updated : current));
      },
    }
  );
  const hide = row => {
    const reason = window.prompt(`Lý do ẩn ${config.label} này?`, 'Vi phạm tiêu chuẩn cộng đồng');
    if (reason === null) return;
    moderate.mutate({ row, status: 'HIDDEN', reason });
  };
  const restore = row => {
    if (!confirm(`Hiện lại ${config.label} này cho người dùng?`)) return;
    moderate.mutate({ row, status: 'PUBLISHED', reason: '' });
  };
  const actionButton = row =>
    row.statusCode === 'HIDDEN' ? (
      <ActionButton
        icon={RotateCcw}
        label="Hiện lại"
        tone="success"
        disabled={moderate.isPending}
        onClick={() => restore(row)}
      />
    ) : (
      <ActionButton
        icon={EyeOff}
        label="Ẩn"
        tone="danger"
        disabled={moderate.isPending}
        onClick={() => hide(row)}
      />
    );

  return (
    <>
      <div className="title">
        <div>
          <h1>{config.title}</h1>
          <p>{config.description}</p>
        </div>
      </div>
      <div className="toolbar">
        <div>
          <Search />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Tìm theo nội dung, tên hoặc username tác giả..."
          />
        </div>
        <select
          aria-label="Trạng thái"
          value={status}
          onChange={e => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả trạng thái</option>
          {Object.entries(CONTENT_STATUS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`adm-btn ${aiOnly ? 'adm-btn--warning' : 'adm-btn--neutral'}`}
          aria-pressed={aiOnly}
          onClick={() => {
            setAiOnly(!aiOnly);
            setPage(1);
          }}
        >
          <ShieldAlert aria-hidden="true" />
          Chỉ hiện cảnh báo AI
        </button>
      </div>
      <div className="card table adm-table">
        <QueryState query={listQuery}>
          <table>
            <colgroup>
              <col style={{ width: '40%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>NỘI DUNG</th>
                <th>TÁC GIẢ</th>
                <th>{type === 'posts' ? 'TƯƠNG TÁC' : 'THUỘC BÀI VIẾT'}</th>
                <th>TRẠNG THÁI</th>
                <th style={{ textAlign: 'right' }}>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.id} onClick={() => setDetail(row)} className="clickable-row">
                  <td>
                    <div className="adm-cell-title adm-clamp-2">{row.content}</div>
                    <div className="adm-cell-sub adm-content-meta">
                      {row.aiFlagged && <Badge>Cảnh báo AI</Badge>}
                      {row.date}
                    </div>
                  </td>
                  <td>
                    <span className="adm-ellipsis" title={row.author}>
                      {row.author}
                    </span>
                  </td>
                  <td>
                    {type === 'posts' ? (
                      <span className="admin-metrics">
                        <span title="Lượt thích">
                          <Heart /> {row.likes}
                        </span>
                        <span title="Bình luận">
                          <MessageSquare /> {row.comments}
                        </span>
                        <span title="Báo cáo">
                          <Flag /> {row.reports}
                        </span>
                      </span>
                    ) : (
                      <span className="adm-ellipsis" title={row.post}>
                        {row.kind} · {row.post}
                      </span>
                    )}
                  </td>
                  <td>
                    <Badge>{row.status}</Badge>
                  </td>
                  <td>
                    <RowActions>{actionButton(row)}</RowActions>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p className="empty">
              {aiOnly
                ? `Không có ${config.label} nào có cảnh báo AI phù hợp với bộ lọc.`
                : 'Không tìm thấy dữ liệu phù hợp.'}
            </p>
          )}
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} onChange={setPage} />
        </QueryState>
      </div>
      {detail && (
        <DetailModal
          {...config.detail(detail)}
          onClose={() => setDetail(null)}
          actions={actionButton(detail)}
        />
      )}
    </>
  );
}
