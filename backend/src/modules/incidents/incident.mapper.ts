import type { IncidentDTO } from '@twinops/shared';
import type { IncidentDocument } from './incident.model.js';

export function toIncidentDTO(doc: IncidentDocument): IncidentDTO {
  return {
    id: doc.id,
    assetId: doc.assetId.toString(),
    anomalyKey: doc.anomalyKey,
    triggeringMetric: doc.triggeringMetric,
    triggeringValue: doc.triggeringValue,
    thresholdSnapshot: {
      direction: doc.thresholdSnapshot.direction,
      warning: doc.thresholdSnapshot.warning,
      critical: doc.thresholdSnapshot.critical,
      unit: doc.thresholdSnapshot.unit,
    },
    severity: doc.severity,
    peakSeverity: doc.peakSeverity,
    status: doc.status,
    isOpen: doc.isOpen,
    recoveryEligible: doc.recoveryEligible,
    detectedAt: doc.detectedAt.toISOString(),
    lastSeenAt: doc.lastSeenAt.toISOString(),
    count: doc.count,
    recoveredAt: doc.recoveredAt ? doc.recoveredAt.toISOString() : null,
    impactedAssetIds: doc.impactedAssetIds.map((id) => id.toString()),
    acknowledgedAt: doc.acknowledgedAt ? doc.acknowledgedAt.toISOString() : null,
    resolvedAt: doc.resolvedAt ? doc.resolvedAt.toISOString() : null,
    resolutionNote: doc.resolutionNote,
    timeline: doc.timeline.map((t) => ({
      timestamp: t.timestamp,
      actorId: t.actorId,
      actorEmail: t.actorEmail,
      action: t.action,
      ...(t.note ? { note: t.note } : {}),
    })),
    revision: doc.revision,
  };
}
