import { useState } from 'react';
import {
  Search,
  Check,
  X,
  Clock3,
  CircleDot,
  CheckCircle2,
  Ban,
  Flag,
  Gavel,
  Hand,
  RotateCcw,
} from 'lucide-react';
import Badge from '../../shared/components/Badge';
import Modal from '../../shared/components/Modal';
import Pagination from '../../shared/components/Pagination';
import { adminApi } from '../services/adminApi';
import { REPORT_ACTION, REPORT_STATUS, REPORT_TYPE } from '../services/mappers';
import { useAdminAction, useAdminReports } from '../services/useAdminData';
import { QueryState } from '../core/QueryState';
import DetailModal, { ActionButton, RowActions } from '../core/DetailModal';
import { reportDetail, shortId } from '../core/details';

const CLOSED = ['RESOLVED', 'REJECTED'];
// Biện pháp có thể áp dụng theo loại đối tượng bị báo cáo.
const ACTIONS_BY_TYPE = {
  POST: ['NONE', 'HIDE_CONTENT', 'WARN_USER', 'LOCK_USER'],
  COMMENT: ['NONE', 'HIDE_CONTENT', 'WARN_USER', 'LOCK_USER'],
  USER: ['NONE', 'WARN_USER', 'LOCK_USER'],
  MESSAGE: ['NONE', 'WARN_USER', 'LOCK_USER'],
};

// Danh sách báo cáo vi phạm. Bấm vào một báo cáo để xem chi tiết và xử lý.
export default function ReportsPage({ notify, fixedType }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState(fixedType || '');
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState(null);
  const [resolving, setResolving] = useState(null);
  const reportsQuery = useAdminReports();
  const all = (reportsQuery.data ?? []).filter(item => !fixedType || item.typeCode === fixedType);
  const rows = all.filter(
    item =>
      JSON.stringify(item).toLowerCase().includes(query.toLowerCase()) &&
      (!statusFilter || item.statusCode === statusFilter) &&
      (!typeFilter || item.typeCode === typeFilter)
  );
  // Luôn đọc bản mới nhất từ cache để cửa sổ chi tiết cập nhật sau mỗi thao tác.
  const detail = all.find(item => item.id === detailId);

  const updateStatus = useAdminAction(
    ({ report, status, note, action }) =>
      adminApi.setReportStatus(report.id, status, { note, action }),
    {
      notify,
      success: (_, { status, action }) =>
        `Đã chuyển báo cáo sang "${REPORT_STATUS[status]}"${
          action && action !== 'NONE' ? ` và ${REPORT_ACTION[action].toLowerCase()}` : ''
        }`,
      onSuccess: () => setResolving(null),
    }
  );
  const busy = updateStatus.isPending;
  const startReview = report =>
    updateStatus.mutate({ report, status: 'IN_REVIEW', action: 'NONE' });
  const reject = report => {
    const note = window.prompt(
      'Lý do từ chối báo cáo?',
      'Nội dung không vi phạm tiêu chuẩn cộng đồng'
    );
    if (note !== null) updateStatus.mutate({ report, status: 'REJECTED', note, action: 'NONE' });
  };
  const resolve = report => {
    setDetailId(null);
    setResolving(report);
  };
  const reopen = report => {
    if (
      !window.confirm(
        'Mở lại báo cáo này để tiếp tục xử lý? Kết quả cũ vẫn được lưu trong nhật ký hoạt động.'
      )
    )
      return;
    updateStatus.mutate({
      report,
      status: 'IN_REVIEW',
      action: 'NONE',
      note: 'Mở lại báo cáo để xử lý lại',
    });
  };

  const count = code => all.filter(item => item.statusCode === code).length;
  const summaries = [
    ['Chờ xử lý', count('PENDING'), Clock3, 'amber'],
    ['Đang xử lý', count('IN_REVIEW'), CircleDot, 'blue'],
    ['Đã xử lý', count('RESOLVED'), CheckCircle2, 'green'],
    ['Từ chối', count('REJECTED'), Ban, 'slate'],
  ];

  return (
    <>
      {fixedType === 'MESSAGE' && (
        <div className="title">
          <div>
            <h1>Báo cáo tin nhắn</h1>
            <p>Chỉ xem bằng chứng tin nhắn do người dùng cung cấp.</p>
          </div>
        </div>
      )}
      <div className="report-summary-grid">
        {summaries.map(([label, value, Icon, tone]) => (
          <article key={label} className={tone}>
            <span>
              <Icon />
            </span>
            <div>
              <small>{label}</small>
              <b>{reportsQuery.isPending ? '…' : value}</b>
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
            placeholder="Tìm lý do, người báo cáo, người vi phạm hoặc nội dung..."
          />
        </div>
        {!fixedType && (
          <select
            value={typeFilter}
            onChange={event => {
              setTypeFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả loại</option>
            {Object.entries(REPORT_TYPE).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        )}
        <select
          value={statusFilter}
          onChange={event => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả trạng thái</option>
          {Object.entries(REPORT_STATUS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <section className="card report-list">
        <header>
          <div>
            <Flag />
            <span>
              <b>Danh sách báo cáo</b>
              <small>{rows.length} bản ghi phù hợp · bấm vào báo cáo để xem chi tiết</small>
            </span>
          </div>
        </header>
        <div className="report-columns" aria-hidden="true">
          <span>Mã / loại</span>
          <span>Nội dung báo cáo</span>
          <span>Thời gian</span>
          <span>Trạng thái</span>
          <span>Thao tác</span>
        </div>
        <QueryState query={reportsQuery}>
          {rows.slice((page - 1) * 8, page * 8).map(report => (
            <article key={report.id} onClick={() => setDetailId(report.id)}>
              <div className="report-id">
                <span title={report.id}>{shortId(report.id)}</span>
                <Badge>{report.type}</Badge>
              </div>
              <div className="report-main">
                <b className="adm-ellipsis" title={report.reason}>
                  {report.reason}
                </b>
                <q className="adm-ellipsis" title={report.targetPreview}>
                  {report.targetPreview}
                </q>
                <small className="adm-ellipsis">
                  {report.offender && (
                    <>
                      Người vi phạm <strong>{report.offender}</strong> ·{' '}
                    </>
                  )}
                  bởi {report.reporter}
                </small>
              </div>
              <div className="report-date">{report.date}</div>
              <Badge>{report.status}</Badge>
              <RowActions>
                {CLOSED.includes(report.statusCode) ? (
                  <span className="adm-muted">
                    {report.actionCode !== 'NONE' ? report.action : 'Đã đóng'}
                  </span>
                ) : (
                  <>
                    <ActionButton
                      icon={X}
                      label="Từ chối"
                      tone="danger"
                      disabled={busy}
                      onClick={() => reject(report)}
                    />
                    <ActionButton
                      icon={Gavel}
                      label="Xử lý"
                      tone="success"
                      disabled={busy}
                      onClick={() => resolve(report)}
                    />
                  </>
                )}
              </RowActions>
            </article>
          ))}
          {!rows.length && <div className="empty">Không có báo cáo phù hợp với bộ lọc.</div>}
          <Pagination page={page} total={rows.length} onChange={setPage} />
        </QueryState>
      </section>
      {detail && (
        <DetailModal
          {...reportDetail(detail)}
          onClose={() => setDetailId(null)}
          actions={
            CLOSED.includes(detail.statusCode) ? (
              <ActionButton
                icon={RotateCcw}
                label="Mở lại báo cáo"
                tone="primary"
                disabled={busy}
                onClick={() => reopen(detail)}
              />
            ) : (
              <>
                {detail.statusCode === 'PENDING' && (
                  <ActionButton
                    icon={Hand}
                    label="Nhận xử lý"
                    tone="primary"
                    disabled={busy}
                    onClick={() => startReview(detail)}
                  />
                )}
                <ActionButton
                  icon={X}
                  label="Từ chối"
                  tone="danger"
                  disabled={busy}
                  onClick={() => reject(detail)}
                />
                <ActionButton
                  icon={Gavel}
                  label="Xử lý vi phạm"
                  tone="success"
                  disabled={busy}
                  onClick={() => resolve(detail)}
                />
              </>
            )
          }
        />
      )}
      {resolving && (
        <ResolveDialog
          report={resolving}
          pending={busy}
          onClose={() => setResolving(null)}
          onSubmit={({ action, note }) =>
            updateStatus.mutate({ report: resolving, status: 'RESOLVED', action, note })
          }
        />
      )}
    </>
  );
}

function ResolveDialog({ report, pending, onClose, onSubmit }) {
  const options = ACTIONS_BY_TYPE[report.typeCode] || ['NONE'];
  const [action, setAction] = useState(options.includes('HIDE_CONTENT') ? 'HIDE_CONTENT' : 'NONE');
  const [note, setNote] = useState('');
  return (
    <Modal title="Xử lý báo cáo vi phạm" onClose={onClose}>
      <form
        className="admin-resolve"
        onSubmit={event => {
          event.preventDefault();
          onSubmit({ action, note: note.trim() });
        }}
      >
        <div className="adm-detail-body">
          <small>Nội dung bị báo cáo ({report.type.toLowerCase()})</small>
          <p>{report.targetPreview}</p>
        </div>
        <p>
          Lý do báo cáo: <b>{report.reason}</b>
          {report.offender && (
            <>
              <br />
              Người vi phạm: <b>{report.offender}</b>
            </>
          )}
        </p>
        <label>Biện pháp xử lý</label>
        <select value={action} onChange={event => setAction(event.target.value)}>
          {options.map(code => (
            <option key={code} value={code}>
              {REPORT_ACTION[code]}
            </option>
          ))}
        </select>
        <label>Ghi chú xử lý</label>
        <textarea
          rows="3"
          value={note}
          onChange={event => setNote(event.target.value)}
          placeholder="Ghi chú sẽ được lưu vào báo cáo và gửi kèm cảnh báo (nếu có)"
        />
        <footer className="adm-detail-actions">
          <div />
          <div>
            <ActionButton label="Hủy" onClick={onClose} />
            <button className="adm-btn adm-btn--success" disabled={pending}>
              <Check />
              <span>{pending ? 'Đang xử lý...' : 'Xác nhận xử lý'}</span>
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  );
}
