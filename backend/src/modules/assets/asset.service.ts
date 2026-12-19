import { Types, type FilterQuery } from 'mongoose';
import {
  ASSET_METRIC_SPECS,
  getDefaultThresholdsForType,
  getSlotDefinition,
  type AssetDTO,
  type AssetType,
  type MetricThreshold,
  type PaginationMeta,
  type TelemetrySampleDTO,
} from '@twinops/shared';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { IncidentModel } from '../incidents/incident.model.js';
import { TelemetryModel } from '../telemetry/telemetry.model.js';
import { AssetModel, type AssetDocument } from './asset.model.js';
import { toAssetDTO } from './asset.mapper.js';
import { hasDependencyCycle, computeDownstreamImpact } from './dependencyGraph.js';

// Serialize dependency graph modifications to prevent concurrent cycle races
let graphMutationQueue: Promise<void> = Promise.resolve();

function withSerializedGraphMutation<T>(fn: () => Promise<T>): Promise<T> {
  const run = graphMutationQueue.then(fn, fn);
  graphMutationQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function validateThresholdsForType(
  type: AssetType,
  thresholds: Record<string, MetricThreshold>,
): void {
  const allowedMetrics = Object.keys(ASSET_METRIC_SPECS[type].metrics);
  for (const [key, threshold] of Object.entries(thresholds)) {
    if (!allowedMetrics.includes(key)) {
      throw new ValidationError(`Metric "${key}" is not valid for asset type ${type}`);
    }
    if (
      threshold.direction === 'HIGH_IS_BAD'
        ? !(threshold.warning < threshold.critical)
        : !(threshold.warning > threshold.critical)
    ) {
      throw new ValidationError(`Invalid threshold ordering for metric "${key}"`);
    }
  }
}

async function validateDependencyIds(
  targetAssetId: string | null,
  dependencyIds: string[],
): Promise<Types.ObjectId[]> {
  const uniqueIds = [...new Set(dependencyIds)];
  if (targetAssetId && uniqueIds.includes(targetAssetId)) {
    throw new ValidationError('An asset cannot depend on itself');
  }

  if (uniqueIds.length === 0) {
    return [];
  }

  const activeAssets = await AssetModel.find({ archivedAt: null })
    .select('_id dependencyIds')
    .lean();

  const activeIdSet = new Set(activeAssets.map((a) => a._id.toString()));
  for (const depId of uniqueIds) {
    if (!activeIdSet.has(depId)) {
      throw new ValidationError(`Referenced dependency asset "${depId}" does not exist or is archived`);
    }
  }

  if (targetAssetId) {
    const graphNodes = activeAssets.map((a) => ({
      id: a._id.toString(),
      dependencyIds: (a.dependencyIds ?? []).map((d) => d.toString()),
    }));

    if (hasDependencyCycle(targetAssetId, uniqueIds, graphNodes)) {
      throw new ConflictError('Dependency update would create a cycle');
    }
  }

  return uniqueIds.map((id) => new Types.ObjectId(id));
}

export async function listAssets(query: {
  page: number;
  limit: number;
  search?: string;
  type?: string;
  zone?: string;
  status?: string;
  includeArchived?: boolean;
}): Promise<{ items: AssetDTO[]; meta: PaginationMeta }> {
  const filter: FilterQuery<AssetDocument> = {};
  if (!query.includeArchived) {
    filter.archivedAt = null;
  }
  if (query.type) {
    filter.type = query.type;
  }
  if (query.zone) {
    filter.zone = query.zone;
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ code: regex }, { name: regex }];
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    AssetModel.find(filter).sort({ code: 1 }).skip(skip).limit(query.limit),
    AssetModel.countDocuments(filter),
  ]);

  return {
    items: docs.map(toAssetDTO),
    meta: { page: query.page, limit: query.limit, total },
  };
}

export async function getAssetById(
  id: string,
): Promise<{ asset: AssetDTO; latestTelemetry: TelemetrySampleDTO | null }> {
  const doc = await AssetModel.findById(id);
  if (!doc) {
    throw new NotFoundError('Asset not found');
  }

  const latest = await TelemetryModel.findOne({ assetId: doc._id })
    .sort({ recordedAt: -1 })
    .lean();

  const latestTelemetry: TelemetrySampleDTO | null = latest
    ? {
        id: latest._id.toString(),
        assetId: latest.assetId.toString(),
        recordedAt: latest.recordedAt.toISOString(),
        metrics: latest.metrics,
        computedStatus: latest.computedStatus,
        healthScore: latest.healthScore,
      }
    : null;

  return {
    asset: toAssetDTO(doc),
    latestTelemetry,
  };
}

export async function createAsset(
  input: {
    code: string;
    name: string;
    type: AssetType;
    zone: 'A' | 'B' | 'C' | 'D';
    slot: string;
    thresholds?: Record<string, MetricThreshold>;
    dependencyIds: string[];
  },
  actorId: string,
): Promise<AssetDTO> {
  return withSerializedGraphMutation(async () => {
    const slotDef = getSlotDefinition(input.slot);
    if (!slotDef) {
      throw new ValidationError(`Unknown placement slot "${input.slot}"`);
    }
    if (slotDef.zone !== input.zone) {
      throw new ValidationError(`Slot "${input.slot}" belongs to zone ${slotDef.zone}, not ${input.zone}`);
    }
    if (slotDef.allowedType !== input.type) {
      throw new ValidationError(
        `Slot "${input.slot}" only accepts ${slotDef.allowedType} equipment`,
      );
    }

    const thresholds = input.thresholds
      ? { ...getDefaultThresholdsForType(input.type), ...input.thresholds }
      : getDefaultThresholdsForType(input.type);
    validateThresholdsForType(input.type, thresholds);

    const [codeExists, slotOccupied, dependencyObjectIds] = await Promise.all([
      AssetModel.exists({ code: input.code }),
      AssetModel.exists({ slot: input.slot, archivedAt: null }),
      validateDependencyIds(null, input.dependencyIds),
    ]);

    if (codeExists) {
      throw new ConflictError(`Asset code "${input.code}" is already in use`);
    }
    if (slotOccupied) {
      throw new ConflictError(`Placement slot "${input.slot}" is already occupied`);
    }

    try {
      const created = await AssetModel.create({
        code: input.code,
        name: input.name,
        type: input.type,
        zone: input.zone,
        modelKey: slotDef.modelKey,
        slot: slotDef.slot,
        position: slotDef.position,
        rotationY: slotDef.rotationY,
        thresholds,
        dependencyIds: dependencyObjectIds,
        status: 'NO_DATA',
        healthScore: null,
        lastSeenAt: null,
        revision: 1,
        archivedAt: null,
      });

      await recordAudit({
        actorId,
        actorType: 'OPERATOR',
        action: 'ASSET_CREATED',
        entityType: 'ASSET',
        entityId: created.id,
        context: { code: created.code, slot: created.slot },
      });

      return toAssetDTO(created);
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: number }).code === 11000
      ) {
        throw new ConflictError('Asset code or placement slot already exists');
      }
      throw err;
    }
  });
}

export async function updateAsset(
  id: string,
  input: {
    name?: string;
    slot?: string;
    thresholds?: Record<string, MetricThreshold>;
    dependencyIds?: string[];
  },
  actorId: string,
): Promise<AssetDTO> {
  return withSerializedGraphMutation(async () => {
    const asset = await AssetModel.findById(id);
    if (!asset || asset.archivedAt !== null) {
      throw new NotFoundError('Active asset not found');
    }

    if (input.slot && input.slot !== asset.slot) {
      const slotDef = getSlotDefinition(input.slot);
      if (!slotDef) {
        throw new ValidationError(`Unknown placement slot "${input.slot}"`);
      }
      if (slotDef.allowedType !== asset.type) {
        throw new ValidationError(`Slot "${input.slot}" only accepts ${slotDef.allowedType} equipment`);
      }
      const occupied = await AssetModel.exists({
        slot: input.slot,
        archivedAt: null,
        _id: { $ne: asset._id },
      });
      if (occupied) {
        throw new ConflictError(`Placement slot "${input.slot}" is already occupied`);
      }
      asset.slot = slotDef.slot;
      asset.zone = slotDef.zone;
      asset.modelKey = slotDef.modelKey;
      asset.position = slotDef.position;
      asset.rotationY = slotDef.rotationY;
    }

    if (input.name !== undefined) {
      asset.name = input.name;
    }

    if (input.thresholds !== undefined) {
      const merged = {
        ...toAssetDTO(asset).thresholds,
        ...input.thresholds,
      };
      validateThresholdsForType(asset.type, merged);
      for (const [k, v] of Object.entries(merged)) {
        asset.thresholds.set(k, v);
      }
    }

    if (input.dependencyIds !== undefined) {
      asset.dependencyIds = await validateDependencyIds(asset.id, input.dependencyIds);
    }

    asset.revision += 1;
    await asset.save();

    await recordAudit({
      actorId,
      actorType: 'OPERATOR',
      action: 'ASSET_UPDATED',
      entityType: 'ASSET',
      entityId: asset.id,
      context: { code: asset.code, revision: asset.revision },
    });

    return toAssetDTO(asset);
  });
}

export async function archiveAsset(id: string, actorId: string): Promise<AssetDTO> {
  return withSerializedGraphMutation(async () => {
    const asset = await AssetModel.findById(id);
    if (!asset || asset.archivedAt !== null) {
      throw new NotFoundError('Active asset not found');
    }

    const [hasOpenIncident, hasDependents] = await Promise.all([
      IncidentModel.exists({ assetId: asset._id, isOpen: true }),
      AssetModel.exists({ dependencyIds: asset._id, archivedAt: null }),
    ]);

    if (hasOpenIncident) {
      throw new ConflictError('Cannot archive an asset with active incidents');
    }
    if (hasDependents) {
      throw new ConflictError('Cannot archive an asset referenced by active downstream equipment');
    }

    asset.archivedAt = new Date();
    asset.revision += 1;
    await asset.save();

    await recordAudit({
      actorId,
      actorType: 'OPERATOR',
      action: 'ASSET_ARCHIVED',
      entityType: 'ASSET',
      entityId: asset.id,
      context: { code: asset.code },
    });

    return toAssetDTO(asset);
  });
}

export async function getAssetTelemetry(
  id: string,
  limit = 60,
): Promise<TelemetrySampleDTO[]> {
  const asset = await AssetModel.findById(id).select('_id').lean();
  if (!asset) {
    throw new NotFoundError('Asset not found');
  }

  const boundedLimit = Math.max(1, Math.min(200, limit));
  const samples = await TelemetryModel.find({ assetId: asset._id })
    .sort({ recordedAt: -1 })
    .limit(boundedLimit)
    .lean();

  return samples.reverse().map((s) => ({
    id: s._id.toString(),
    assetId: s.assetId.toString(),
    recordedAt: s.recordedAt.toISOString(),
    metrics: s.metrics,
    computedStatus: s.computedStatus,
    healthScore: s.healthScore,
  }));
}

export async function getAssetImpact(id: string): Promise<{
  originAssetId: string;
  impacted: Array<{ assetId: string; code: string; name: string; depth: number }>;
}> {
  const origin = await AssetModel.findById(id).select('_id archivedAt').lean();
  if (!origin || origin.archivedAt !== null) {
    throw new NotFoundError('Active asset not found');
  }

  const activeAssets = await AssetModel.find({ archivedAt: null })
    .select('_id code name dependencyIds')
    .lean();

  const nodes = activeAssets.map((a) => ({
    id: a._id.toString(),
    dependencyIds: (a.dependencyIds ?? []).map((d) => d.toString()),
  }));
  const byId = new Map(activeAssets.map((a) => [a._id.toString(), a]));

  const impacted = computeDownstreamImpact(origin._id.toString(), nodes).map((item) => {
    const target = byId.get(item.assetId);
    return {
      assetId: item.assetId,
      code: target?.code ?? item.assetId,
      name: target?.name ?? item.assetId,
      depth: item.depth,
    };
  });

  return {
    originAssetId: origin._id.toString(),
    impacted,
  };
}
