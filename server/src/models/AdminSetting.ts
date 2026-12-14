import mongoose, { Schema, Model } from 'mongoose';

// Thiết lập quản trị toàn hệ thống: chỉ có một document với key = 'global'.
export interface IAdminSetting {
  key: string;
  requireReportReview: boolean;
  suspiciousActivityAlert: boolean;
  browserNotifications: boolean;
  confirmSensitiveActions: boolean;
  maintenanceMode: boolean;
  autoFlagReportThreshold: number;
  updatedBy?: mongoose.Types.ObjectId;
  updatedAt?: Date;
}

export const adminSettingKeys = [
  'requireReportReview',
  'suspiciousActivityAlert',
  'browserNotifications',
  'confirmSensitiveActions',
  'maintenanceMode',
] as const;

const AdminSettingSchema = new Schema<IAdminSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    requireReportReview: { type: Boolean, default: true },
    suspiciousActivityAlert: { type: Boolean, default: true },
    browserNotifications: { type: Boolean, default: true },
    confirmSensitiveActions: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    // Số báo cáo để bài viết tự chuyển sang trạng thái REPORTED (0 = tắt).
    autoFlagReportThreshold: { type: Number, default: 3, min: 0, max: 100 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'admin_settings',
    toJSON: {
      transform: (_, ret: any) => {
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const AdminSetting: Model<IAdminSetting> =
  mongoose.models.AdminSetting || mongoose.model<IAdminSetting>('AdminSetting', AdminSettingSchema);

export async function getAdminSettings() {
  return AdminSetting.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global' } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

// ---- Chế độ bảo trì: đọc nhanh (cache 5 giây) để kiểm tra trên mọi request ----
export const MAINTENANCE_MESSAGE = 'Hệ thống đang bảo trì, vui lòng quay lại sau.';
let maintenanceCache: { value: boolean; at: number } | null = null;

export async function isMaintenanceMode() {
  if (maintenanceCache && Date.now() - maintenanceCache.at < 5000) return maintenanceCache.value;
  const settings = await AdminSetting.findOne({ key: 'global' }).select('maintenanceMode').lean();
  maintenanceCache = { value: Boolean(settings?.maintenanceMode), at: Date.now() };
  return maintenanceCache.value;
}

/** Gọi sau khi Admin lưu thiết lập để chế độ bảo trì có hiệu lực ngay. */
export function clearAdminSettingsCache() {
  maintenanceCache = null;
}
