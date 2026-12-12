import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IMonthArchive extends Document {
  _id: mongoose.Types.ObjectId;
  monthKey: string;
  title: string;
  winnerUserId: mongoose.Types.ObjectId | null;
  winnerName: string;
  winnerImage?: string;
  winnerPrayersCount: number;
  winnerPoints: number;
  finalizedAt: Date;
}

const MonthArchiveSchema = new Schema<IMonthArchive>({
  monthKey: {
    type: String,
    required: true,
    unique: true,
  },
  title: {
    type: String,
    default: 'بطل الشهر',
  },
  winnerUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true,
  },
  winnerName: { type: String, default: '' },
  winnerImage: { type: String },
  winnerPrayersCount: { type: Number, default: 0 },
  winnerPoints: { type: Number, default: 0 },
  finalizedAt: { type: Date, default: Date.now },
});

export const MonthArchive: Model<IMonthArchive> =
  mongoose.models.MonthArchive ||
  mongoose.model<IMonthArchive>('MonthArchive', MonthArchiveSchema);
