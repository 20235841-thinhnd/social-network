import mongoose, { Schema, Model } from 'mongoose';

// Lịch sử thông báo hệ thống do Admin phát (mỗi lần phát tạo N Notification cho người nhận).
export const broadcastAudiences = ['ALL', 'WARNING', 'USER'] as const;
export type BroadcastAudience = (typeof broadcastAudiences)[number];

export interface IBroadcast {
  adminId: mongoose.Types.ObjectId;
  adminName: string;
  title: string;
  content: string;
  type: 'SYSTEM' | 'WARNING';
  audience: BroadcastAudience;
  targetUser?: string;
  recipientsCount: number;
  createdAt: Date;
}

const BroadcastSchema = new Schema<IBroadcast>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    adminName: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    type: { type: String, enum: ['SYSTEM', 'WARNING'], default: 'SYSTEM' },
    audience: { type: String, enum: broadcastAudiences, default: 'ALL' },
    targetUser: { type: String, default: '' },
    recipientsCount: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'broadcasts',
    toJSON: {
      transform: (_, ret: any) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);
BroadcastSchema.index({ createdAt: -1 });

export const Broadcast: Model<IBroadcast> =
  mongoose.models.Broadcast || mongoose.model<IBroadcast>('Broadcast', BroadcastSchema);
