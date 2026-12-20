import mongoose, { Schema, Types } from 'mongoose';
import { contentStatuses } from './Post';

export const commentContentLimit = 2000;
export const maxCommentDepth = 8;

export interface IComment {
  postId: Types.ObjectId;
  authorId: Types.ObjectId;
  parentId: Types.ObjectId | null;
  content: string;
  aiFlagged?: boolean;
  likesCount: number;
  status: (typeof contentStatuses)[number];
  moderationReason?: string;
  moderatedBy?: Types.ObjectId;
  moderatedAt?: Date;
  createdAt: Date;
}

const schema = new Schema<IComment>({
  postId: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
  authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  parentId: { type: Schema.Types.ObjectId, ref: 'Comment', default: null },
  content: { type: String, trim: true, required: true, maxlength: commentContentLimit },
  aiFlagged: Boolean,
  likesCount: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: contentStatuses, default: 'PUBLISHED', required: true },
  // Kiểm duyệt của Admin (ẩn/khôi phục bình luận).
  moderationReason: { type: String, default: '' },
  moderatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  moderatedAt: Date,
},{ timestamps: true, collection: 'comments' });

schema.index({ postId: 1, parentId: 1, createdAt: 1, _id: 1 });
schema.index({ postId: 1, createdAt: 1, _id: 1 });
schema.index({ createdAt: -1, _id: -1 }, { partialFilterExpression: { aiFlagged: true } });

export const Comment: mongoose.Model<IComment> = mongoose.models.Comment || mongoose.model('Comment', schema);
