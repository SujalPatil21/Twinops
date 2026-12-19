import type { AssetDTO, MetricThreshold } from '@twinops/shared';
import type { AssetDocument } from './asset.model.js';

export function toAssetDTO(doc: AssetDocument): AssetDTO {
  const thresholdsRecord: Record<string, MetricThreshold> = {};
  if (doc.thresholds instanceof Map) {
    for (const [k, v] of doc.thresholds.entries()) {
      thresholdsRecord[k] = {
        direction: v.direction,
        warning: v.warning,
        critical: v.critical,
        unit: v.unit,
      };
    }
  } else if (doc.thresholds && typeof doc.thresholds === 'object') {
    for (const [k, v] of Object.entries(doc.thresholds as Record<string, MetricThreshold>)) {
      thresholdsRecord[k] = {
        direction: v.direction,
        warning: v.warning,
        critical: v.critical,
        unit: v.unit,
      };
    }
  }

  return {
    id: doc.id,
    code: doc.code,
    name: doc.name,
    type: doc.type,
    zone: doc.zone,
    modelKey: doc.modelKey,
    slot: doc.slot,
    position: {
      x: doc.position.x,
      y: doc.position.y,
      z: doc.position.z,
    },
    rotationY: doc.rotationY,
    thresholds: thresholdsRecord,
    dependencyIds: doc.dependencyIds.map((id) => id.toString()),
    status: doc.status,
    healthScore: doc.healthScore,
    lastSeenAt: doc.lastSeenAt ? doc.lastSeenAt.toISOString() : null,
    revision: doc.revision,
    archivedAt: doc.archivedAt ? doc.archivedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
