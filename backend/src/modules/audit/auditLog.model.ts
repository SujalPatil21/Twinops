import mongoose, { Schema, type Document } from 'mongoose';

export interface AuditLogDocument extends Document {
  actorId: string;
  actorType: 'OPERATOR' | 'SYSTEM';
  action: string;
  entityType: 'ASSET' | 'INCIDENT' | 'SIMULATION' | 'SETTINGS' | 'AUTH';
  entityId: string;
  timestamp: Date;
  context?: Record<string, unknown>;
}

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    actorId: { type: String, required: true },
    actorType: { type: String, enum: ['OPERATOR', 'SYSTEM'], required: true },
    action: { type: String, required: true },
    entityType: {
      type: String,
      enum: ['ASSET', 'INCIDENT', 'SIMULATION', 'SETTINGS', 'AUTH'],
      required: true,
    },
    entityId: { type: String, required: true },
    timestamp: { type: Date, required: true, default: () => new Date() },
    context: { type: Schema.Types.Mixed },
  },
  { versionKey: false },
);

auditLogSchema.index({ entityType: 1, entityId: 1, timestamp: -1 });

export const AuditLogModel = mongoose.model<AuditLogDocument>('AuditLog', auditLogSchema);
