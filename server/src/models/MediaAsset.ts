import mongoose, { Schema, Types } from 'mongoose';

export interface IMediaAsset {
  ownerId: Types.ObjectId;
  postId: Types.ObjectId | null;
  publicId: string;
  resourceType: 'image' | 'video';
  format: string;
}

const schema = new Schema<IMediaAsset>({
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  postId: { type: Schema.Types.ObjectId, ref: 'Post', default: null },
  publicId: { type: String, required: true },
  resourceType: { type: String, enum: ['image', 'video'], required: true },
  format: { type: String, required: true },
}, { timestamps: true, collection: 'media_assets' });

export const MediaAsset: mongoose.Model<IMediaAsset> =
  mongoose.models.MediaAsset || mongoose.model('MediaAsset', schema);
