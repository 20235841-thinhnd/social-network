import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
import { errorText } from '../services/useAdminData';

// Hiển thị trạng thái đang tải / lỗi cho một useQuery. Trả về null khi đã có dữ liệu.
export function QueryState({ query, children }) {
  if (query.isPending)
    return (
      <div className="empty admin-state">
        <Loader2 className="admin-spin" /> Đang tải dữ liệu...
      </div>
    );
  if (query.isError)
    return (
      <div className="empty admin-state error">
        <AlertTriangle /> {errorText(query.error)}
        <button onClick={() => query.refetch()}>
          <RotateCcw /> Thử lại
        </button>
      </div>
    );
  return children ?? null;
}
