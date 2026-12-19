import mongoose, { Schema, type Document } from 'mongoose';

export interface SettingsDocument extends Document {
  key: 'singleton';
  simulationIntervalMs: number;
  updatedAt: Date;
}

const settingsSchema = new Schema<SettingsDocument>(
  {
    key: {
      type: String,
      enum: ['singleton'],
      default: 'singleton',
      unique: true,
      required: true,
    },
    simulationIntervalMs: {
      type: Number,
      default: 5000,
      min: 2000,
      max: 30000,
      required: true,
    },
  },
  { timestamps: true },
);

export const SettingsModel = mongoose.model<SettingsDocument>('Settings', settingsSchema);
