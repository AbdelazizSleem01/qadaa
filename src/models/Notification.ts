import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type NotificationType =
  | 'overtake'
  | 'winner'
  | 'admin'
  | 'milestone'
  | 'community'
  | 'system';

export interface INotification extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId | null;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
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
      enum: ['overtake', 'winner', 'admin', 'milestone', 'community', 'system'],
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
    link: {
      type: String,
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

if (
  mongoose.models.Notification &&
  !mongoose.models.Notification.schema.path('link')
) {
  delete mongoose.models.Notification;
}

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', NotificationSchema);
