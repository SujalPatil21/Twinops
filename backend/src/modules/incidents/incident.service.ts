import { Types, type ClientSession, type FilterQuery } from 'mongoose';
import type {
  IncidentDTO,
  IncidentSeverity,
  IncidentStatus,
  MetricThreshold,
  OperatorDTO,
  PaginationMeta,
} from '@twinops/shared';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/errors.js';
import { AssetModel } from '../assets/asset.model.js';
import { computeDownstreamImpact } from '../assets/dependencyGraph.js';
import { recordAudit } from '../audit/audit.service.js';
import { evaluateMetricSeverity } from '../telemetry/healthEvaluator.js';
import { TelemetryModel } from '../telemetry/telemetry.model.js';
import { toIncidentDTO } from './incident.mapper.js';
import { IncidentModel, type IncidentDocument } from './incident.model.js';

const ALLOWED_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  DETECTED: ['ACKNOWLEDGED'],
  ACKNOWLEDGED: ['INVESTIGATING', 'RESOLVED'],
  INVESTIGATING: ['RESOLVED'],
  RESOLVED: [],
};

export interface UpsertIncidentInput {
  assetId: Types.ObjectId;
  metric: string;
  value: number;
  threshold: MetricThreshold;
  severity: IncidentSeverity;
  now: Date;
  impactedAssetIds: Types.ObjectId[];
}

export interface UpsertIncidentResult {
  incident: IncidentDTO;
  created: boolean;
}

export async function upsertSustainedIncident(
  input: UpsertIncidentInput,
  session?: ClientSession,
): Promise<UpsertIncidentResult> {
  const anomalyKey = `METRIC:${input.metric}`;

  const existing = await IncidentModel.findOne(
    { assetId: input.assetId, anomalyKey, isOpen: true },
    null,
    session ? { session } : undefined,
  );

  if (existing) {
    const nextPeak: IncidentSeverity =
      existing.peakSeverity === 'CRITICAL' || input.severity === 'CRITICAL'
        ? 'CRITICAL'
        : 'WARNING';

    existing.lastSeenAt = input.now;
    existing.triggeringValue = input.value;
    existing.severity = input.severity;
    existing.peakSeverity = nextPeak;
    existing.recoveryEligible = false;
    existing.recoveredAt = null;
    existing.count += 1;
    existing.revision += 1;
    await existing.save(session ? { session } : undefined);

    return { incident: toIncidentDTO(existing), created: false };
  }

  try {
    const [createdDoc] = await IncidentModel.create(
      [
        {
          assetId: input.assetId,
          anomalyKey,
          triggeringMetric: input.metric,
          triggeringValue: input.value,
          thresholdSnapshot: input.threshold,
          severity: input.severity,
          peakSeverity: input.severity,
          status: 'DETECTED',
          isOpen: true,
          recoveryEligible: false,
          detectedAt: input.now,
          lastSeenAt: input.now,
          count: 1,
          recoveredAt: null,
          impactedAssetIds: input.impactedAssetIds,
          acknowledgedAt: null,
          resolvedAt: null,
          resolutionNote: null,
          timeline: [
            {
              timestamp: input.now.toISOString(),
              actorId: 'system',
              actorEmail: 'simulation-engine',
              action: 'DETECTED',
              note: `${input.metric} reached ${input.value} ${input.threshold.unit} (${input.severity})`,
            },
          ],
          revision: 1,
        },
      ],
      session ? { session } : undefined,
    );

    return { incident: toIncidentDTO(createdDoc!), created: true };
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: number }).code === 11000
    ) {
      // Concurrent duplicate-key fallback
      const concurrent = await IncidentModel.findOne(
        { assetId: input.assetId, anomalyKey, isOpen: true },
        null,
        session ? { session } : undefined,
      );
      if (concurrent) {
        concurrent.lastSeenAt = input.now;
        concurrent.count += 1;
        concurrent.revision += 1;
        await concurrent.save(session ? { session } : undefined);
        return { incident: toIncidentDTO(concurrent), created: false };
      }
    }
    throw err;
  }
}

export async function markOpenIncidentsRecovered(
  assetId: Types.ObjectId,
  now: Date,
  session?: ClientSession,
): Promise<IncidentDTO[]> {
  const openDocs = await IncidentModel.find(
    { assetId, isOpen: true, recoveryEligible: false },
    null,
    session ? { session } : undefined,
  );

  const updated: IncidentDTO[] = [];
  for (const doc of openDocs) {
    doc.recoveryEligible = true;
    doc.recoveredAt = now;
    doc.revision += 1;
    doc.timeline.push({
      timestamp: now.toISOString(),
      actorId: 'system',
      actorEmail: 'simulation-engine',
      action: 'RECOVERY_ELIGIBLE',
      note: 'Condition returned to normal for 3 consecutive samples',
    });
    await doc.save(session ? { session } : undefined);
    updated.push(toIncidentDTO(doc));
  }

  return updated;
}

export async function listIncidents(query: {
  page: number;
  limit: number;
  status?: IncidentStatus;
  severity?: IncidentSeverity;
  assetId?: string;
  isOpen?: boolean;
}): Promise<{ items: IncidentDTO[]; meta: PaginationMeta }> {
  const filter: FilterQuery<IncidentDocument> = {};
  if (query.status) filter.status = query.status;
  if (query.severity) filter.severity = query.severity;
  if (query.assetId) filter.assetId = new Types.ObjectId(query.assetId);
  if (query.isOpen !== undefined) filter.isOpen = query.isOpen;

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    IncidentModel.find(filter).sort({ isOpen: -1, lastSeenAt: -1 }).skip(skip).limit(query.limit),
    IncidentModel.countDocuments(filter),
  ]);

  return {
    items: docs.map(toIncidentDTO),
    meta: { page: query.page, limit: query.limit, total },
  };
}

export async function getIncidentById(id: string): Promise<{
  incident: IncidentDTO;
  currentImpactedAssetIds: string[];
}> {
  const doc = await IncidentModel.findById(id);
  if (!doc) {
    throw new NotFoundError('Incident not found');
  }

  const activeAssets = await AssetModel.find({ archivedAt: null })
    .select('_id dependencyIds')
    .lean();
  const nodes = activeAssets.map((a) => ({
    id: a._id.toString(),
    dependencyIds: (a.dependencyIds ?? []).map((d) => d.toString()),
  }));

  const currentImpacted = computeDownstreamImpact(doc.assetId.toString(), nodes).map(
    (entry) => entry.assetId,
  );

  return {
    incident: toIncidentDTO(doc),
    currentImpactedAssetIds: currentImpacted,
  };
}

export async function transitionIncidentStatus(
  id: string,
  targetStatus: 'ACKNOWLEDGED' | 'INVESTIGATING' | 'RESOLVED',
  resolutionNote: string | undefined,
  operator: OperatorDTO,
): Promise<IncidentDTO> {
  const doc = await IncidentModel.findById(id);
  if (!doc) {
    throw new NotFoundError('Incident not found');
  }

  if (!doc.isOpen || doc.status === 'RESOLVED') {
    throw new ConflictError('Resolved incidents cannot be modified');
  }

  const allowed = ALLOWED_TRANSITIONS[doc.status];
  if (!allowed.includes(targetStatus)) {
    throw new ConflictError(`Cannot transition incident from ${doc.status} to ${targetStatus}`);
  }

  const now = new Date();

  if (targetStatus === 'RESOLVED') {
    const trimmedNote = resolutionNote?.trim();
    if (!trimmedNote) {
      throw new ValidationError('A non-empty resolution note is required to resolve an incident');
    }

    // Atomically revalidate recovery condition before allowing resolution
    if (!doc.recoveryEligible) {
      throw new ConflictError(
        'Cannot resolve incident before the triggering condition has recovered',
      );
    }

    const [asset, latestSample] = await Promise.all([
      AssetModel.findById(doc.assetId),
      TelemetryModel.findOne({ assetId: doc.assetId }).sort({ recordedAt: -1 }).lean(),
    ]);

    if (asset && latestSample) {
      const latestVal = latestSample.metrics[doc.triggeringMetric];
      const threshold = asset.thresholds.get(doc.triggeringMetric) ?? doc.thresholdSnapshot;
      if (typeof latestVal === 'number') {
        const evalResult = evaluateMetricSeverity(latestVal, threshold);
        if (evalResult.severity !== 'NORMAL') {
          doc.recoveryEligible = false;
          doc.revision += 1;
          await doc.save();
          throw new ConflictError(
            `Cannot resolve incident while ${doc.triggeringMetric} is ${evalResult.severity}`,
          );
        }
      }
    }

    doc.status = 'RESOLVED';
    doc.isOpen = false;
    doc.resolvedAt = now;
    doc.resolutionNote = trimmedNote;
    doc.timeline.push({
      timestamp: now.toISOString(),
      actorId: operator.id,
      actorEmail: operator.email,
      action: 'RESOLVED',
      note: trimmedNote,
    });
  } else {
    doc.status = targetStatus;
    if (targetStatus === 'ACKNOWLEDGED') {
      doc.acknowledgedAt = now;
    }
    doc.timeline.push({
      timestamp: now.toISOString(),
      actorId: operator.id,
      actorEmail: operator.email,
      action: targetStatus,
    });
  }

  doc.revision += 1;
  await doc.save();

  await recordAudit({
    actorId: operator.id,
    actorType: 'OPERATOR',
    action: `INCIDENT_${targetStatus}`,
    entityType: 'INCIDENT',
    entityId: doc.id,
    context: { assetId: doc.assetId.toString(), status: doc.status },
  });

  return toIncidentDTO(doc);
}
