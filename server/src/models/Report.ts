import mongoose, { Schema, Document, Model } from 'mongoose';

export const reportActions = ['NONE', 'HIDE_CONTENT', 'WARN_USER', 'LOCK_USER'] as const;
export type ReportAction = (typeof reportActions)[number];

export interface IReport extends Document {
  id: string;
  reporterId: mongoose.Types.ObjectId;
  type: 'POST' | 'COMMENT' | 'USER' | 'MESSAGE';
  targetId: string;
  reason: string;
  status: 'PENDING' | 'IN_REVIEW' | 'RESOLVED' | 'REJECTED';
  resolvedBy?: mongoose.Types.ObjectId;
  resolvedAt?: Date;
  resolutionNote?: string;
  actionTaken: ReportAction;
  createdAt: Date;
  updatedAt: Date;
}

const ReportSchema = new Schema<IReport>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['POST', 'COMMENT', 'USER', 'MESSAGE'],
      required: true,
      default: 'POST',
    },
    targetId: { type: String, required: true },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED'],
      default: 'PENDING',
    },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    // Phục vụ Admin: thời điểm xử lý, ghi chú và biện pháp đã áp dụng lên đối tượng bị báo cáo.
    resolvedAt: { type: Date },
    resolutionNote: { type: String, default: '', maxlength: 1000 },
    actionTaken: { type: String, enum: reportActions, default: 'NONE' },
  },
  {
    timestamps: true,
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

ReportSchema.index({ status: 1, createdAt: -1 });

export const Report: Model<IReport> =
  mongoose.models.Report || mongoose.model<IReport>('Report', ReportSchema);
