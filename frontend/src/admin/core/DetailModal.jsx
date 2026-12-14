import Badge from '../../shared/components/Badge';
import Modal from '../../shared/components/Modal';

/** Nút thao tác có chữ. tone: neutral | primary | success | warning | danger */
export function ActionButton({ icon: Icon, label, tone = 'neutral', onClick, disabled, title }) {
  return (
    <button
      type="button"
      className={`adm-btn adm-btn--${tone}`}
      title={title || label}
      aria-label={label}
      disabled={disabled}
      onClick={event => {
        event.stopPropagation();
        onClick?.();
      }}
    >
      {Icon && <Icon />}
      <span>{label}</span>
    </button>
  );
}

/** Nhóm nút thao tác trong một dòng bảng (không mở chi tiết khi bấm vào vùng nút). */
export function RowActions({ children }) {
  return (
    <div
      className="adm-row-actions"
      role="group"
      aria-label="Thao tác"
      onClick={event => event.stopPropagation()}
    >
      {children}
    </div>
  );
}

/**
 * Cửa sổ xem chi tiết một bản ghi.
 * - avatar: chữ viết tắt hoặc phần tử icon
 * - badges: danh sách nhãn trạng thái
 * - body / bodyLabel: nội dung dài hiển thị đầy đủ
 * - fields: [[nhãn, giá trị], ...] — giá trị rỗng sẽ được bỏ qua
 * - actions: các ActionButton hiển thị ở chân cửa sổ
 */
export default function DetailModal({
  title,
  heading,
  subheading,
  avatar,
  badges = [],
  body,
  bodyLabel,
  image,
  fields = [],
  actions,
  onClose,
}) {
  const visibleFields = fields.filter(
    ([, value]) => value !== undefined && value !== null && value !== ''
  );
  return (
    <Modal title={title} onClose={onClose}>
      <div className="adm-detail">
        <div className="adm-detail-head">
          {avatar && <span className="adm-detail-avatar">{avatar}</span>}
          <div>
            <h4>{heading}</h4>
            {subheading && <p>{subheading}</p>}
          </div>
          <div className="adm-detail-badges">
            {badges.filter(Boolean).map(badge => (
              <Badge key={badge}>{badge}</Badge>
            ))}
          </div>
        </div>
        {body && (
          <div className="adm-detail-body">
            {bodyLabel && <small>{bodyLabel}</small>}
            <p>{body}</p>
          </div>
        )}
        {image && <img className="adm-detail-image" src={image} alt="" />}
        {visibleFields.length > 0 && (
          <dl className="adm-detail-grid">
            {visibleFields.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <footer className="adm-detail-actions">
          <div>{actions}</div>
          <ActionButton label="Đóng" onClick={onClose} />
        </footer>
      </div>
    </Modal>
  );
}
