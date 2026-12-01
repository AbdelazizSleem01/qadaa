import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type NotificationType =
  | 'overtake'
  | 'winner'
  | 'admin'
  | 'milestone'
  | 'system';

export interface INotification extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId | null;
  type: NotificationType;
  title: string;
  message: string;
  readBy: string[];
  deletedBy: string[];
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    type: {
      type: String,
      enum: ['overtake', 'winner', 'admin', 'milestone', 'system'],
      default: 'system',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    readBy: {
      type: [String],
      default: [],
    },
    deletedBy: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', NotificationSchema);
