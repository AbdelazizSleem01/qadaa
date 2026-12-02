import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { PrayerBreakdown } from '@/lib/prayers';

export interface IArchivedStanding {
  userId: mongoose.Types.ObjectId;
  name: string;
  image?: string;
  points: number;
  totalPrayers: number;
  breakdown: PrayerBreakdown;
}

export interface IWeekArchive extends Document {
  _id: mongoose.Types.ObjectId;
  weekKey: string;
  startDate: Date;
  endDate: Date;
  winnerUserId: mongoose.Types.ObjectId | null;
  winnerName: string;
  winnerPoints: number;
  winnerPrayersCount: number;
  prizeNote: string;
  standings: IArchivedStanding[];
  finalizedAt: Date;
}

const ArchivedStandingSchema = new Schema<IArchivedStanding>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    image: { type: String },
    points: { type: Number, required: true },
    totalPrayers: { type: Number, required: true },
    breakdown: {
      fajr: { type: Number, default: 0 },
      dhuhr: { type: Number, default: 0 },
      asr: { type: Number, default: 0 },
      maghrib: { type: Number, default: 0 },
      isha: { type: Number, default: 0 },
    },
  },
  { _id: false }
);

const WeekArchiveSchema = new Schema<IWeekArchive>({
  weekKey: {
    type: String,
    required: true,
    unique: true,
  },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  winnerUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  winnerName: { type: String, default: '' },
  winnerPoints: { type: Number, default: 0 },
  winnerPrayersCount: { type: Number, default: 0 },
  prizeNote: { type: String, default: '' },
  standings: { type: [ArchivedStandingSchema], default: [] },
  finalizedAt: { type: Date, default: Date.now },
});

export const WeekArchive: Model<IWeekArchive> =
  mongoose.models.WeekArchive ||
  mongoose.model<IWeekArchive>('WeekArchive', WeekArchiveSchema);
