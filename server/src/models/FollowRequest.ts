import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IFollowRequest extends Document {
  _id: mongoose.Types.ObjectId;
  id: string;
  requesterId: mongoose.Types.ObjectId;
  recipientId: mongoose.Types.ObjectId;
  createdAt: Date;
}

const FollowRequestSchema = new Schema<IFollowRequest>(
  {
    requesterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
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
    toObject: {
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

FollowRequestSchema.index({ requesterId: 1, recipientId: 1 }, { unique: true });
FollowRequestSchema.index({ recipientId: 1, createdAt: -1 });

export const FollowRequest: Model<IFollowRequest> =
  mongoose.models.FollowRequest ||
  mongoose.model<IFollowRequest>('FollowRequest', FollowRequestSchema);
