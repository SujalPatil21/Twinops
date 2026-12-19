import mongoose, { type Types } from 'mongoose';
import type {
  ActiveFaultDTO,
  AssetUpdatedPayload,
  FaultType,
  IncidentEventPayload,
  IncidentSeverity,
  SimulationPresetName,
  SimulationStatusDTO,
  TelemetryUpdatePayload,
} from '@twinops/shared';
import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { NotFoundError, ValidationError } from '../utils/errors.js';
import { toAssetDTO } from '../modules/assets/asset.mapper.js';
import { AssetModel } from '../modules/assets/asset.model.js';
import { computeDownstreamImpact } from '../modules/assets/dependencyGraph.js';
import { recordAudit } from '../modules/audit/audit.service.js';
import {
  markOpenIncidentsRecovered,
  upsertSustainedIncident,
} from '../modules/incidents/incident.service.js';
import { SettingsModel } from '../modules/settings/settings.model.js';
import {
  advanceMetricStreak,
  type MetricStreakState,
} from '../modules/telemetry/anomalyService.js';
import { evaluateAssetHealth } from '../modules/telemetry/healthEvaluator.js';
import {
  generateSimulatedMetrics,
  isFaultCompatible,
} from '../modules/telemetry/telemetryGenerator.js';
import { TelemetryModel } from '../modules/telemetry/telemetry.model.js';
import {
  emitAssetUpdated,
  emitIncidentCreated,
  emitIncidentUpdated,
  emitSimulationStatus,
  emitTelemetryUpdate,
} from '../sockets/socketGateway.js';

interface InternalFault {
  assetId: string;
  faultType: FaultType;
  severity: IncidentSeverity;
  injectedAt: string;
}

const PRESET_SPECS: Record<
  Exclude<SimulationPresetName, 'NORMAL_OPERATIONS' | 'RECOVERY'>,
  Array<{ code: string; faultType: FaultType; severity: IncidentSeverity }>
> = {
  DEGRADED_INFRASTRUCTURE: [
    { code: 'RACK-03', faultType: 'TEMPERATURE_SPIKE', severity: 'WARNING' },
    { code: 'RACK-07', faultType: 'POWER_FAILURE', severity: 'WARNING' },
    { code: 'COOL-02', faultType: 'COOLING_FAILURE', severity: 'WARNING' },
    { code: 'UPS-02', faultType: 'POWER_FAILURE', severity: 'WARNING' },
  ],
  MULTI_SYSTEM_FAILURE: [
    { code: 'COOL-03', faultType: 'COOLING_FAILURE', severity: 'CRITICAL' },
    { code: 'UPS-02', faultType: 'POWER_FAILURE', severity: 'CRITICAL' },
    { code: 'RACK-05', faultType: 'TEMPERATURE_SPIKE', severity: 'WARNING' },
    { code: 'RACK-06', faultType: 'POWER_FAILURE', severity: 'WARNING' },
    { code: 'COOL-01', faultType: 'COOLING_FAILURE', severity: 'WARNING' },
    { code: 'NET-02', faultType: 'NETWORK_FAILURE', severity: 'WARNING' },
  ],
};

class SimulationScheduler {
  private running = false;
  private generation = 0;
  private intervalMs = getEnv().SIMULATION_DEFAULT_INTERVAL_MS;
  private updatedAt = new Date().toISOString();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private activeTickPromise: Promise<void> | null = null;
  private lifecycleQueue: Promise<void> = Promise.resolve();
  private activeFaults = new Map<string, InternalFault>();
  private streaks = new Map<string, MetricStreakState>();

  private serialize<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.lifecycleQueue.then(fn, fn);
    this.lifecycleQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  public getStatus(): SimulationStatusDTO {
    const faults: ActiveFaultDTO[] = [...this.activeFaults.values()];
    return {
      running: this.running,
      intervalMs: this.intervalMs,
      generation: this.generation,
      activeFaults: faults,
      updatedAt: this.updatedAt,
    };
  }

  public async syncIntervalFromSettings(): Promise<void> {
    const settings = await SettingsModel.findOne({ key: 'singleton' }).lean();
    if (settings && settings.simulationIntervalMs >= 2000 && settings.simulationIntervalMs <= 30000) {
      this.intervalMs = settings.simulationIntervalMs;
    }
  }

  public async setIntervalMs(intervalMs: number): Promise<SimulationStatusDTO> {
    return this.serialize(async () => {
      this.intervalMs = intervalMs;
      this.updatedAt = new Date().toISOString();
      if (this.running && this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
        this.scheduleNextTick(this.generation, intervalMs);
      }
      const status = this.getStatus();
      emitSimulationStatus(status);
      return status;
    });
  }

  public async start(actorId?: string): Promise<SimulationStatusDTO> {
    return this.serialize(async () => {
      if (this.running) {
        return this.getStatus();
      }
      await this.syncIntervalFromSettings();
      this.running = true;
      this.generation += 1;
      this.updatedAt = new Date().toISOString();

      const status = this.getStatus();
      emitSimulationStatus(status);

      if (actorId) {
        await recordAudit({
          actorId,
          actorType: 'OPERATOR',
          action: 'SIMULATION_STARTED',
          entityType: 'SIMULATION',
          entityId: 'scheduler',
          context: { generation: this.generation, intervalMs: this.intervalMs },
        });
      }

      this.scheduleNextTick(this.generation, 50);
      return status;
    });
  }

  public async stop(actorId?: string): Promise<SimulationStatusDTO> {
    return this.serialize(async () => {
      if (!this.running && !this.activeTickPromise) {
        return this.getStatus();
      }
      this.running = false;
      this.generation += 1;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      if (this.activeTickPromise) {
        await this.activeTickPromise;
      }

      this.updatedAt = new Date().toISOString();
      const status = this.getStatus();
      emitSimulationStatus(status);

      if (actorId) {
        await recordAudit({
          actorId,
          actorType: 'OPERATOR',
          action: 'SIMULATION_STOPPED',
          entityType: 'SIMULATION',
          entityId: 'scheduler',
          context: { generation: this.generation },
        });
      }

      return status;
    });
  }

  public async reset(actorId?: string): Promise<SimulationStatusDTO> {
    return this.serialize(async () => {
      this.running = false;
      this.generation += 1;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      if (this.activeTickPromise) {
        await this.activeTickPromise;
      }

      this.activeFaults.clear();
      this.streaks.clear();
      this.updatedAt = new Date().toISOString();

      const status = this.getStatus();
      emitSimulationStatus(status);

      if (actorId) {
        await recordAudit({
          actorId,
          actorType: 'OPERATOR',
          action: 'SIMULATION_RESET',
          entityType: 'SIMULATION',
          entityId: 'scheduler',
        });
      }

      return status;
    });
  }

  public async injectFault(
    assetId: string,
    faultType: FaultType,
    actorId: string,
    severity: IncidentSeverity = 'CRITICAL',
  ): Promise<SimulationStatusDTO> {
    return this.serialize(async () => {
      const asset = await AssetModel.findById(assetId).lean();
      if (!asset || asset.archivedAt !== null) {
        throw new NotFoundError('Active asset not found');
      }
      if (!isFaultCompatible(asset.type, faultType)) {
        throw new ValidationError(
          `Fault "${faultType}" is not compatible with asset type ${asset.type}`,
        );
      }

      this.activeFaults.set(assetId, {
        assetId,
        faultType,
        severity,
        injectedAt: new Date().toISOString(),
      });
      this.updatedAt = new Date().toISOString();

      await recordAudit({
        actorId,
        actorType: 'OPERATOR',
        action: 'FAULT_INJECTED',
        entityType: 'SIMULATION',
        entityId: assetId,
        context: { assetCode: asset.code, faultType, severity },
      });

      const status = this.getStatus();
      emitSimulationStatus(status);
      if (this.running && this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
        this.scheduleNextTick(this.generation, 250);
      }
      return status;
    });
  }

  public async applyPreset(
    preset: SimulationPresetName,
    actorId: string,
  ): Promise<{ status: SimulationStatusDTO; appliedCount: number; skippedCodes: string[] }> {
    return this.serialize(async () => {
      this.activeFaults.clear();
      let appliedCount = 0;
      const skippedCodes: string[] = [];

      if (preset === 'DEGRADED_INFRASTRUCTURE' || preset === 'MULTI_SYSTEM_FAILURE') {
        const entries = PRESET_SPECS[preset] ?? [];
        const docs = await AssetModel.find({
          archivedAt: null,
          code: { $in: entries.map((e) => e.code) },
        }).lean();
        const byCode = new Map(docs.map((d) => [d.code, d]));

        for (const entry of entries) {
          const doc = byCode.get(entry.code);
          if (!doc || !isFaultCompatible(doc.type, entry.faultType)) {
            skippedCodes.push(entry.code);
            continue;
          }
          const id = doc._id.toString();
          this.activeFaults.set(id, {
            assetId: id,
            faultType: entry.faultType,
            severity: entry.severity,
            injectedAt: new Date().toISOString(),
          });
          appliedCount += 1;
        }
      }

      this.updatedAt = new Date().toISOString();

      await recordAudit({
        actorId,
        actorType: 'OPERATOR',
        action: 'SIMULATION_PRESET_APPLIED',
        entityType: 'SIMULATION',
        entityId: 'scheduler',
        context: { preset, appliedCount, skippedCodes },
      });

      const status = this.getStatus();
      emitSimulationStatus(status);
      if (this.running && this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
        this.scheduleNextTick(this.generation, 150);
      }

      return { status, appliedCount, skippedCodes };
    });
  }

  public async clearFault(assetId: string, actorId: string): Promise<SimulationStatusDTO> {
    return this.serialize(async () => {
      this.activeFaults.delete(assetId);
      this.updatedAt = new Date().toISOString();

      await recordAudit({
        actorId,
        actorType: 'OPERATOR',
        action: 'FAULT_CLEARED',
        entityType: 'SIMULATION',
        entityId: assetId,
      });

      const status = this.getStatus();
      emitSimulationStatus(status);
      if (this.running && this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
        this.scheduleNextTick(this.generation, 250);
      }
      return status;
    });
  }

  private scheduleNextTick(expectedGen: number, delayMs: number): void {
    if (!this.running || this.generation !== expectedGen) {
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.running || this.generation !== expectedGen) {
        return;
      }
      const tickPromise = this.executeTick(expectedGen).finally(() => {
        if (this.activeTickPromise === tickPromise) {
          this.activeTickPromise = null;
        }
        if (this.running && this.generation === expectedGen) {
          this.scheduleNextTick(expectedGen, this.intervalMs);
        }
      });
      this.activeTickPromise = tickPromise;
    }, delayMs);
  }

  public async executeTick(expectedGen: number): Promise<void> {
    if (this.generation !== expectedGen) {
      return;
    }

    const activeAssetDocs = await AssetModel.find({ archivedAt: null });
    if (activeAssetDocs.length === 0 || this.generation !== expectedGen) {
      return;
    }

    const now = new Date();
    const graphNodes = activeAssetDocs.map((a) => ({
      id: a.id,
      dependencyIds: a.dependencyIds.map((d) => d.toString()),
    }));

    const pendingTelemetryEvents: TelemetryUpdatePayload[] = [];
    const pendingAssetEvents: AssetUpdatedPayload[] = [];
    const pendingIncidentCreated: IncidentEventPayload[] = [];
    const pendingIncidentUpdated: IncidentEventPayload[] = [];
    const nextStreaks = new Map(this.streaks);

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (this.generation !== expectedGen) {
          throw new Error('STALE_GENERATION');
        }

        const telemetryBatch: Array<{
          assetId: Types.ObjectId;
          recordedAt: Date;
          metrics: Record<string, number>;
          computedStatus: 'NORMAL' | 'WARNING' | 'CRITICAL';
          healthScore: number;
        }> = [];

        for (const doc of activeAssetDocs) {
          const dto = toAssetDTO(doc);
          const activeOverride = this.activeFaults.get(doc.id);
          const metrics = generateSimulatedMetrics(
            doc.type,
            activeOverride?.faultType,
            Math.random,
            activeOverride?.severity ?? 'CRITICAL',
          );
          const evaluation = evaluateAssetHealth(metrics, dto.thresholds);
          const computedStatus =
            evaluation.status === 'WARNING' || evaluation.status === 'CRITICAL'
              ? evaluation.status
              : 'NORMAL';

          telemetryBatch.push({
            assetId: doc._id as Types.ObjectId,
            recordedAt: now,
            metrics,
            computedStatus,
            healthScore: evaluation.healthScore,
          });

          doc.status = computedStatus;
          doc.healthScore = evaluation.healthScore;
          doc.lastSeenAt = now;
          doc.revision += 1;
          await doc.save({ session });

          pendingTelemetryEvents.push({
            assetId: doc.id,
            recordedAt: now.toISOString(),
            metrics,
            status: computedStatus,
            healthScore: evaluation.healthScore,
          });

          pendingAssetEvents.push({
            assetId: doc.id,
            status: computedStatus,
            healthScore: evaluation.healthScore,
            lastSeenAt: now.toISOString(),
            revision: doc.revision,
          });

          const streakKey = doc.id;
          const transition = advanceMetricStreak(
            nextStreaks.get(streakKey),
            computedStatus === 'NORMAL' ? 'NORMAL' : computedStatus,
          );
          nextStreaks.set(streakKey, transition.nextState);

          if (transition.shouldOpenOrUpdateIncident && evaluation.worstMetric) {
            const impacted = computeDownstreamImpact(doc.id, graphNodes).map(
              (entry) => new mongoose.Types.ObjectId(entry.assetId),
            );
            const result = await upsertSustainedIncident(
              {
                assetId: doc._id as Types.ObjectId,
                metric: evaluation.worstMetric.metric,
                value: evaluation.worstMetric.value,
                threshold: evaluation.worstMetric.threshold,
                severity: transition.incidentSeverity ?? evaluation.worstMetric.severity as 'WARNING' | 'CRITICAL',
                now,
                impactedAssetIds: impacted,
              },
              session,
            );

            const payload: IncidentEventPayload = {
              incidentId: result.incident.id,
              assetId: result.incident.assetId,
              status: result.incident.status,
              severity: result.incident.severity,
              peakSeverity: result.incident.peakSeverity,
              recoveryEligible: result.incident.recoveryEligible,
              lastSeenAt: result.incident.lastSeenAt,
              revision: result.incident.revision,
            };

            if (result.created) {
              pendingIncidentCreated.push(payload);
            } else {
              pendingIncidentUpdated.push(payload);
            }
          } else if (transition.shouldMarkRecovered) {
            const recovered = await markOpenIncidentsRecovered(
              doc._id as Types.ObjectId,
              now,
              session,
            );
            for (const inc of recovered) {
              pendingIncidentUpdated.push({
                incidentId: inc.id,
                assetId: inc.assetId,
                status: inc.status,
                severity: inc.severity,
                peakSeverity: inc.peakSeverity,
                recoveryEligible: inc.recoveryEligible,
                lastSeenAt: inc.lastSeenAt,
                revision: inc.revision,
              });
            }
          }
        }

        await TelemetryModel.insertMany(telemetryBatch, { session });
      });

      // Commit succeeded — update volatile streaks and publish post-commit Socket.IO events
      if (this.generation === expectedGen) {
        this.streaks = nextStreaks;
        for (const ev of pendingTelemetryEvents) emitTelemetryUpdate(ev);
        for (const ev of pendingAssetEvents) emitAssetUpdated(ev);
        for (const ev of pendingIncidentCreated) emitIncidentCreated(ev);
        for (const ev of pendingIncidentUpdated) emitIncidentUpdated(ev);
      }
    } catch (err) {
      if ((err as Error).message !== 'STALE_GENERATION') {
        logger.error({ err }, 'Simulation tick failed');
      }
    } finally {
      await session.endSession();
    }
  }
}

export const simulationScheduler = new SimulationScheduler();
