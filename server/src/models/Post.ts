import mongoose, { Schema, Types } from 'mongoose';

export const postPrivacies = ['PUBLIC', 'FRIENDS', 'PRIVATE'] as const;
export type PostPrivacy = (typeof postPrivacies)[number];
export const contentStatuses = ['PUBLISHED', 'REPORTED', 'HIDDEN'] as const;
export const visibleStatuses = ['PUBLISHED', 'REPORTED'];
export const postContentLimit = 5000;

export interface IPost {
  authorId: Types.ObjectId;
  content: string;
  aiFlagged?: boolean;
  image?: string;
  video?: string;
  mediaId?: Types.ObjectId;
  privacy: PostPrivacy;
  status: (typeof contentStatuses)[number];
  likesCount: number;
  commentsCount: number;
  reportsCount: number;
  interactionVersion: number;
  moderationReason?: string;
  moderatedBy?: Types.ObjectId;
  moderatedAt?: Date;
  createdAt: Date;
}

const schema = new Schema<IPost>({
  authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, trim: true, default: '', maxlength: postContentLimit },
  aiFlagged: Boolean,
  image: String,
  video: String,
  mediaId: { type: Schema.Types.ObjectId, ref: 'MediaAsset' },
  privacy: { type: String, enum: postPrivacies, default: 'PUBLIC', required: true },
  status: { type: String, enum: contentStatuses, default: 'PUBLISHED', required: true },
  likesCount: { type: Number, default: 0, min: 0 },
  commentsCount: { type: Number, default: 0, min: 0 },
  reportsCount: { type: Number, default: 0, min: 0 },
  interactionVersion: { type: Number, default: 0 },
  // Kiểm duyệt của Admin (ẩn/khôi phục bài viết).
  moderationReason: { type: String, default: '' },
  moderatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  moderatedAt: Date,
},{ timestamps: true, collection: 'posts' });

schema.index({ authorId: 1, createdAt: -1, _id: -1 });
schema.index({ status: 1, createdAt: -1, _id: -1 });
schema.index({ createdAt: -1, _id: -1 }, { partialFilterExpression: { aiFlagged: true } });

export const Post: mongoose.Model<IPost> = mongoose.models.Post || mongoose.model('Post', schema);
