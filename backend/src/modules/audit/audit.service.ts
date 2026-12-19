import type { ClientSession } from 'mongoose';
import { AuditLogModel } from './auditLog.model.js';

export interface AuditEntryInput {
  actorId: string;
  actorType: 'OPERATOR' | 'SYSTEM';
  action: string;
  entityType: 'ASSET' | 'INCIDENT' | 'SIMULATION' | 'SETTINGS' | 'AUTH';
  entityId: string;
  context?: Record<string, unknown>;
}

export async function recordAudit(
  entry: AuditEntryInput,
  session?: ClientSession,
): Promise<void> {
  await AuditLogModel.create(
    [
      {
        ...entry,
        timestamp: new Date(),
      },
    ],
    session ? { session } : undefined,
  );
}
