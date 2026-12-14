import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, total, pageSize = 8, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return <div className="pagination-summary">Hiển thị {total} bản ghi</div>;
  return (
    <footer className="pagination-bar">
      <span>
        Hiển thị {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} trong {total} bản
        ghi
      </span>
      <div>
        <button disabled={page === 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft />
        </button>
        {Array.from({ length: pages }, (_, index) => index + 1).map(number => (
          <button
            key={number}
            className={number === page ? 'active' : ''}
            onClick={() => onChange(number)}
          >
            {number}
          </button>
        ))}
        <button disabled={page === pages} onClick={() => onChange(page + 1)}>
          <ChevronRight />
        </button>
      </div>
    </footer>
  );
}
