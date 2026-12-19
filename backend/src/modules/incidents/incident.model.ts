import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  IncidentSeverity,
  IncidentStatus,
  IncidentTimelineEntry,
  MetricThreshold,
} from '@twinops/shared';

export interface IncidentDocument extends Document {
  assetId: Types.ObjectId;
  anomalyKey: string;
  triggeringMetric: string;
  triggeringValue: number;
  thresholdSnapshot: MetricThreshold;
  severity: IncidentSeverity;
  peakSeverity: IncidentSeverity;
  status: IncidentStatus;
  isOpen: boolean;
  recoveryEligible: boolean;
  detectedAt: Date;
  lastSeenAt: Date;
  count: number;
  recoveredAt: Date | null;
  impactedAssetIds: Types.ObjectId[];
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
  resolutionNote: string | null;
  timeline: IncidentTimelineEntry[];
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}

const timelineEntrySchema = new Schema<IncidentTimelineEntry>(
  {
    timestamp: { type: String, required: true },
    actorId: { type: String, required: true },
    actorEmail: { type: String, required: true },
    action: { type: String, required: true },
    note: { type: String },
  },
  { _id: false },
);

const thresholdSnapshotSchema = new Schema<MetricThreshold>(
  {
    direction: { type: String, enum: ['HIGH_IS_BAD', 'LOW_IS_BAD'], required: true },
    warning: { type: Number, required: true },
    critical: { type: Number, required: true },
    unit: { type: String, required: true },
  },
  { _id: false },
);

const incidentSchema = new Schema<IncidentDocument>(
  {
    assetId: {
      type: Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
    },
    anomalyKey: {
      type: String,
      required: true,
    },
    triggeringMetric: {
      type: String,
      required: true,
    },
    triggeringValue: {
      type: Number,
      required: true,
    },
    thresholdSnapshot: {
      type: thresholdSnapshotSchema,
      required: true,
    },
    severity: {
      type: String,
      enum: ['WARNING', 'CRITICAL'],
      required: true,
    },
    peakSeverity: {
      type: String,
      enum: ['WARNING', 'CRITICAL'],
      required: true,
    },
    status: {
      type: String,
      enum: ['DETECTED', 'ACKNOWLEDGED', 'INVESTIGATING', 'RESOLVED'],
      default: 'DETECTED',
      required: true,
    },
    isOpen: {
      type: Boolean,
      default: true,
      required: true,
    },
    recoveryEligible: {
      type: Boolean,
      default: false,
      required: true,
    },
    detectedAt: {
      type: Date,
      required: true,
    },
    lastSeenAt: {
      type: Date,
      required: true,
    },
    count: {
      type: Number,
      default: 1,
      required: true,
      min: 1,
    },
    recoveredAt: {
      type: Date,
      default: null,
    },
    impactedAssetIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Asset',
      },
    ],
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionNote: {
      type: String,
      default: null,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    revision: {
      type: Number,
      default: 1,
      required: true,
    },
  },
  { timestamps: true },
);

// Atomic deduplication: at most one open incident per (assetId, anomalyKey)
incidentSchema.index(
  { assetId: 1, anomalyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { isOpen: true },
  },
);

incidentSchema.index({ isOpen: 1, severity: 1, lastSeenAt: -1 });
incidentSchema.index({ status: 1, detectedAt: -1 });

export const IncidentModel = mongoose.model<IncidentDocument>('Incident', incidentSchema);
