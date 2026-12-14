import mongoose, { Schema, Document, Model } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUserSettings {
  emailNotifications: boolean;
  pushNotifications: boolean;
  darkMode: boolean;
}

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  id: string;
  name: string;
  username: string;
  email: string;
  password?: string;
  role: 'USER' | 'ADMIN';
  status: 'ACTIVE' | 'WARNING' | 'LOCKED';
  bio: string;
  avatar: string;
  cover: string;
  isPrivate: boolean;
  settings: IUserSettings;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  statusReason?: string;
  statusUpdatedAt?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['USER', 'ADMIN'], default: 'USER' },
    status: { type: String, enum: ['ACTIVE', 'WARNING', 'LOCKED'], default: 'ACTIVE' },
    bio: { type: String, default: '' },
    avatar: { type: String, default: '' },
    cover: { type: String, default: '' },
    isPrivate: { type: Boolean, default: false },
    settings: {
      emailNotifications: { type: Boolean, default: true },
      pushNotifications: { type: Boolean, default: true },
      darkMode: { type: Boolean, default: false },
    },
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    postsCount: { type: Number, default: 0 },
    // Phục vụ Admin: lý do khóa/cảnh báo gần nhất, thời điểm đổi trạng thái, lần đăng nhập cuối.
    statusReason: { type: String, default: '' },
    statusUpdatedAt: { type: Date },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.password;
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

// Indexes
UserSchema.index({ name: 'text', username: 'text' });

// Pre-save password hash
UserSchema.pre<IUser>('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err: any) {
    next(err);
  }
});

// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
