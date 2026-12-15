import mongoose, { Schema, Document, Model } from 'mongoose';

export type FriendRequestStatus = 'PENDING' | 'ACCEPTED';

export interface IFriendRequest extends Document {
  id: string;
  requesterId: mongoose.Types.ObjectId;
  recipientId: mongoose.Types.ObjectId;
  status: FriendRequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

const FriendRequestSchema = new Schema<IFriendRequest>(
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
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED'],
      default: 'PENDING',
    },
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

FriendRequestSchema.index({ requesterId: 1, recipientId: 1 }, { unique: true });
FriendRequestSchema.index({ recipientId: 1, status: 1, createdAt: -1 });
FriendRequestSchema.index({ requesterId: 1, status: 1, createdAt: -1 });

export const FriendRequest: Model<IFriendRequest> =
  mongoose.models.FriendRequest ||
  mongoose.model<IFriendRequest>('FriendRequest', FriendRequestSchema);
