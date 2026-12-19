import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { AssetStatus, AssetType, AssetZone, MetricThreshold, Vector3D } from '@twinops/shared';

export interface AssetDocument extends Document {
  code: string;
  name: string;
  type: AssetType;
  zone: AssetZone;
  modelKey: string;
  slot: string;
  position: Vector3D;
  rotationY: number;
  thresholds: Map<string, MetricThreshold>;
  dependencyIds: Types.ObjectId[];
  status: AssetStatus;
  healthScore: number | null;
  lastSeenAt: Date | null;
  revision: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const thresholdSchema = new Schema<MetricThreshold>(
  {
    direction: { type: String, enum: ['HIGH_IS_BAD', 'LOW_IS_BAD'], required: true },
    warning: { type: Number, required: true },
    critical: { type: Number, required: true },
    unit: { type: String, required: true },
  },
  { _id: false },
);

const vector3Schema = new Schema<Vector3D>(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    z: { type: Number, required: true },
  },
  { _id: false },
);

const assetSchema = new Schema<AssetDocument>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    type: {
      type: String,
      enum: ['SERVER', 'COOLING', 'UPS', 'NETWORK'],
      required: true,
    },
    zone: {
      type: String,
      enum: ['A', 'B', 'C', 'D'],
      required: true,
    },
    modelKey: {
      type: String,
      required: true,
      trim: true,
    },
    slot: {
      type: String,
      required: true,
      trim: true,
    },
    position: {
      type: vector3Schema,
      required: true,
    },
    rotationY: {
      type: Number,
      required: true,
      default: 0,
    },
    thresholds: {
      type: Map,
      of: thresholdSchema,
      required: true,
    },
    dependencyIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Asset',
      },
    ],
    status: {
      type: String,
      enum: ['NORMAL', 'WARNING', 'CRITICAL', 'OFFLINE', 'PAUSED', 'NO_DATA'],
      default: 'NO_DATA',
      required: true,
    },
    healthScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    lastSeenAt: {
      type: Date,
      default: null,
    },
    revision: {
      type: Number,
      default: 1,
      required: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

// Unique placement slot among active (non-archived) assets
assetSchema.index(
  { slot: 1 },
  {
    unique: true,
    partialFilterExpression: { archivedAt: null },
  },
);

assetSchema.index({ zone: 1, type: 1, archivedAt: 1 });

export const AssetModel = mongoose.model<AssetDocument>('Asset', assetSchema);
