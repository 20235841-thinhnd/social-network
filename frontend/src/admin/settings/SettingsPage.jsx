import { useEffect, useState } from 'react';
import { Save, Bell, ShieldCheck, AlertTriangle, Wrench, LockKeyhole, Flag } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdminAction, useAdminSettings } from '../services/useAdminData';
import { QueryState } from '../core/QueryState';

const ITEMS = [
  [
    'requireReportReview',
    ShieldCheck,
    'Yêu cầu duyệt báo cáo',
    'Báo cáo phải được quản trị viên xác nhận trước khi đóng.',
  ],
  [
    'suspiciousActivityAlert',
    AlertTriangle,
    'Cảnh báo hoạt động đáng ngờ',
    'Thông báo khi phát hiện hành vi tài khoản bất thường.',
  ],
  [
    'browserNotifications',
    Bell,
    'Thông báo trình duyệt',
    'Nhận thông báo ngay khi có báo cáo mới.',
  ],
  [
    'confirmSensitiveActions',
    LockKeyhole,
    'Bảo vệ thao tác nhạy cảm',
    'Yêu cầu xác nhận khi khóa tài khoản hoặc xóa nội dung.',
  ],
  [
    'maintenanceMode',
    Wrench,
    'Chế độ bảo trì',
    'Tạm ngừng truy cập hệ thống trong thời gian bảo trì.',
  ],
];

export default function SettingsPage({ notify }) {
  const settingsQuery = useAdminSettings();
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    if (settingsQuery.data) setSettings(settingsQuery.data);
  }, [settingsQuery.data]);

  const save = useAdminAction(adminApi.saveSettings, {
    notify,
    success: result => result.message,
  });

  return (
    <section className="card admin-settings-page">
      <div className="admin-settings-heading">
        <h3>Thiết lập quản trị</h3>
        <p>Cấu hình kiểm duyệt, thông báo, bảo mật và vận hành hệ thống.</p>
      </div>
      <QueryState query={settingsQuery}>
        {settings && (
          <>
            <div className="admin-setting-list">
              {ITEMS.map(([key, Icon, title, description]) => (
                <label key={key}>
                  <span>
                    <Icon />
                    <span>
                      <b>{title}</b>
                      <small>{description}</small>
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings[key])}
                    onChange={event =>
                      setSettings(current => ({ ...current, [key]: event.target.checked }))
                    }
                  />
                </label>
              ))}
              <label>
                <span>
                  <Flag />
                  <span>
                    <b>Ngưỡng tự gắn cờ nội dung</b>
                    <small>
                      Số báo cáo đang mở để bài viết/bình luận tự chuyển sang &quot;Bị báo cáo&quot;
                      (0 = tắt).
                    </small>
                  </span>
                </span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="admin-threshold"
                  value={settings.autoFlagReportThreshold}
                  onChange={event =>
                    setSettings(current => ({
                      ...current,
                      autoFlagReportThreshold: Number(event.target.value),
                    }))
                  }
                />
              </label>
            </div>
            <button
              className="settings-save preference-save"
              disabled={save.isPending}
              onClick={() => {
                const { key, createdAt, updatedAt, updatedBy, ...payload } = settings;
                save.mutate(payload);
              }}
            >
              <Save />
              {save.isPending ? 'Đang lưu...' : 'Lưu thiết lập quản trị'}
            </button>
          </>
        )}
      </QueryState>
    </section>
  );
}
