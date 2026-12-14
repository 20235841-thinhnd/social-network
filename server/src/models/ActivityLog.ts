import mongoose, { Schema, Document, Model } from 'mongoose';

export const activityTargetTypes = ['USER', 'POST', 'COMMENT', 'REPORT', 'SYSTEM'] as const;
export type ActivityTargetType = (typeof activityTargetTypes)[number];

export interface IActivityLog extends Document {
  id: string;
  adminId: mongoose.Types.ObjectId;
  adminName: string;
  action: string;
  target: string;
  targetType: ActivityTargetType;
  detail: string;
  createdAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    adminName: { type: String, required: true },
    action: { type: String, required: true },
    target: { type: String, required: true },
    targetType: { type: String, enum: activityTargetTypes, default: 'SYSTEM' },
    detail: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      virtuals: true,
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

ActivityLogSchema.index({ createdAt: -1 });

export const ActivityLog: Model<IActivityLog> =
  mongoose.models.ActivityLog || mongoose.model<IActivityLog>('ActivityLog', ActivityLogSchema);
