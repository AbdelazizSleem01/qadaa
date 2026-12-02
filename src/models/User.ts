import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type UserRole = 'member' | 'admin';
export type AuthProviderType = 'credentials' | 'google';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash?: string;
  image?: string;
  role: UserRole;
  provider: AuthProviderType;
  inviteVerified: boolean;
  isActive: boolean;
  hiddenFromLeaderboard: boolean;
  personalGoalDays: number;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      select: false,
    },
    image: {
      type: String,
    },
    role: {
      type: String,
      enum: ['member', 'admin'],
      default: 'member',
    },
    provider: {
      type: String,
      enum: ['credentials', 'google'],
      default: 'credentials',
    },
    inviteVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    hiddenFromLeaderboard: {
      type: Boolean,
      default: false,
    },
    personalGoalDays: {
      type: Number,
      default: 0,
      min: 0,
      max: 36500,
    },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
