import mongoose, { Schema, Types } from 'mongoose';

const postLikeSchema = new Schema<{ postId: Types.ObjectId; userId: Types.ObjectId }>({
  postId: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'post_likes' });
postLikeSchema.index({ postId: 1, userId: 1 }, { unique: true });

const commentLikeSchema = new Schema<{ commentId: Types.ObjectId; userId: Types.ObjectId }>({
  commentId: { type: Schema.Types.ObjectId, ref: 'Comment', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'comment_likes' });
commentLikeSchema.index({ commentId: 1, userId: 1 }, { unique: true });

export const PostLike: mongoose.Model<{ postId: Types.ObjectId; userId: Types.ObjectId }> =
  mongoose.models.PostLike || mongoose.model('PostLike', postLikeSchema);
export const CommentLike: mongoose.Model<{ commentId: Types.ObjectId; userId: Types.ObjectId }> =
  mongoose.models.CommentLike || mongoose.model('CommentLike', commentLikeSchema);
