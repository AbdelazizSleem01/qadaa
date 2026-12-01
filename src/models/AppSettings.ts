import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IAppSettings extends Document {
  key: string;
  groupName: string;
  inviteCode: string;
  currentPrizeNote: string;
  lastDailyReminderDayKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AppSettingsSchema = new Schema<IAppSettings>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'global',
    },
    groupName: {
      type: String,
      default: 'شلة قضاء الفوائت',
      trim: true,
    },
    inviteCode: {
      type: String,
      required: true,
      trim: true,
    },
    currentPrizeNote: {
      type: String,
      default: 'جائزة يتفق عليها الشباب لبطل الأسبوع',
      trim: true,
    },
    lastDailyReminderDayKey: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

export const AppSettings: Model<IAppSettings> =
  mongoose.models.AppSettings ||
  mongoose.model<IAppSettings>('AppSettings', AppSettingsSchema);

export async function getOrCreateSettings(): Promise<IAppSettings> {
  const defaultCode = (process.env.DEFAULT_INVITE_CODE || 'QADAA2026').trim();
  let settings = await AppSettings.findOne({ key: 'global' });
  if (!settings) {
    settings = await AppSettings.create({
      key: 'global',
      groupName: 'شلة قضاء الفوائت',
      inviteCode: defaultCode,
      currentPrizeNote: 'جائزة يتفق عليها الشباب لبطل الأسبوع',
    });
  }
  return settings;
}
