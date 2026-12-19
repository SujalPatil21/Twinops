import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { AssetStatus } from '@twinops/shared';

export interface TelemetryDocument extends Document {
  assetId: Types.ObjectId;
  recordedAt: Date;
  metrics: Record<string, number>;
  computedStatus: AssetStatus;
  healthScore: number;
}

const telemetrySchema = new Schema<TelemetryDocument>(
  {
    assetId: {
      type: Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
    },
    recordedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    metrics: {
      type: Schema.Types.Mixed,
      required: true,
    },
    computedStatus: {
      type: String,
      enum: ['NORMAL', 'WARNING', 'CRITICAL', 'OFFLINE', 'PAUSED', 'NO_DATA'],
      required: true,
    },
    healthScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
  },
  { versionKey: false },
);

telemetrySchema.index({ assetId: 1, recordedAt: -1 });
// Bounded retention: 7 days TTL on recordedAt
telemetrySchema.index({ recordedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export const TelemetryModel = mongoose.model<TelemetryDocument>('Telemetry', telemetrySchema);
