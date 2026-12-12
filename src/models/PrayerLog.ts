import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { PrayerType } from '@/lib/prayers';

export interface IPrayerLog extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  prayerType: PrayerType;
  points: number;
  isCongregation: boolean;
  weekKey: string;
  dayKey: string;
  createdAt: Date;
  updatedAt: Date;
}

const PrayerLogSchema = new Schema<IPrayerLog>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    prayerType: {
      type: String,
      enum: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'],
      required: true,
    },
    points: {
      type: Number,
      required: true,
    },
    isCongregation: {
      type: Boolean,
      default: false,
    },
    weekKey: {
      type: String,
      required: true,
      index: true,
    },
    dayKey: {
      type: String,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

PrayerLogSchema.index({ weekKey: 1, userId: 1 });
PrayerLogSchema.index({ userId: 1, createdAt: -1 });

export const PrayerLog: Model<IPrayerLog> =
  mongoose.models.PrayerLog ||
  mongoose.model<IPrayerLog>('PrayerLog', PrayerLogSchema);
