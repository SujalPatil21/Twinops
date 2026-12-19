import { Router, type Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import type { ApiSuccessResponse, AssetStatus } from '@twinops/shared';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AssetModel } from '../assets/asset.model.js';
import { IncidentModel } from '../incidents/incident.model.js';
import { TelemetryModel } from '../telemetry/telemetry.model.js';

const seriesQuerySchema = z.object({
  assetId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional(),
  metric: z.string().min(1).max(40).default('cpuPct'),
  hours: z.coerce.number().int().min(1).max(168).default(24),
  limit: z.coerce.number().int().min(10).max(500).default(120),
});

const incidentAnalyticsQuerySchema = z.object({
  hours: z.coerce.number().int().min(1).max(168).default(24),
});

export interface OverviewAnalyticsDTO {
  totalAssets: number;
  statusCounts: Record<AssetStatus, number>;
  aggregateHealthScore: number | null;
  openIncidents: number;
  criticalIncidents: number;
}

export interface SeriesPointDTO {
  recordedAt: string;
  value: number;
  assetId: string;
}

export interface IncidentAnalyticsDTO {
  byStatus: Record<string, number>;
  bySeverity: Record<string, number>;
  resolvedCount: number;
  mttrMs: number | null;
}

export function createAnalyticsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get(
    '/overview',
    asyncHandler(async (_req, res: Response<ApiSuccessResponse<OverviewAnalyticsDTO>>) => {
      const [assets, openIncidents, criticalIncidents] = await Promise.all([
        AssetModel.find({ archivedAt: null }).select('status healthScore').lean(),
        IncidentModel.countDocuments({ isOpen: true }),
        IncidentModel.countDocuments({ isOpen: true, severity: 'CRITICAL' }),
      ]);

      const statusCounts: Record<AssetStatus, number> = {
        NORMAL: 0,
        WARNING: 0,
        CRITICAL: 0,
        OFFLINE: 0,
        PAUSED: 0,
        NO_DATA: 0,
      };

      let scoreSum = 0;
      let scoreCount = 0;

      for (const a of assets) {
        statusCounts[a.status] = (statusCounts[a.status] ?? 0) + 1;
        if (typeof a.healthScore === 'number') {
          scoreSum += a.healthScore;
          scoreCount += 1;
        }
      }

      res.status(200).json({
        success: true,
        data: {
          totalAssets: assets.length,
          statusCounts,
          aggregateHealthScore: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : null,
          openIncidents,
          criticalIncidents,
        },
      });
    }),
  );

  router.get(
    '/series',
    asyncHandler(async (req, res: Response<ApiSuccessResponse<SeriesPointDTO[]>>) => {
      const query = seriesQuerySchema.parse(req.query);
      const since = new Date(Date.now() - query.hours * 60 * 60 * 1000);

      const filter: Record<string, unknown> = {
        recordedAt: { $gte: since },
        [`metrics.${query.metric}`]: { $exists: true },
      };
      if (query.assetId) {
        filter.assetId = new Types.ObjectId(query.assetId);
      }

      const samples = await TelemetryModel.find(filter)
        .sort({ recordedAt: 1 })
        .limit(query.limit)
        .select('assetId recordedAt metrics')
        .lean();

      const points: SeriesPointDTO[] = samples
        .filter((s) => typeof s.metrics?.[query.metric] === 'number')
        .map((s) => ({
          assetId: s.assetId.toString(),
          recordedAt: s.recordedAt.toISOString(),
          value: s.metrics[query.metric]!,
        }));

      res.status(200).json({ success: true, data: points });
    }),
  );

  router.get(
    '/incidents',
    asyncHandler(async (req, res: Response<ApiSuccessResponse<IncidentAnalyticsDTO>>) => {
      const query = incidentAnalyticsQuerySchema.parse(req.query);
      const since = new Date(Date.now() - query.hours * 60 * 60 * 1000);

      const incidents = await IncidentModel.find({ detectedAt: { $gte: since } })
        .select('status severity detectedAt resolvedAt')
        .lean();

      const byStatus: Record<string, number> = {
        DETECTED: 0,
        ACKNOWLEDGED: 0,
        INVESTIGATING: 0,
        RESOLVED: 0,
      };
      const bySeverity: Record<string, number> = {
        WARNING: 0,
        CRITICAL: 0,
      };

      let resolvedDurationSum = 0;
      let resolvedCount = 0;

      for (const inc of incidents) {
        byStatus[inc.status] = (byStatus[inc.status] ?? 0) + 1;
        bySeverity[inc.severity] = (bySeverity[inc.severity] ?? 0) + 1;
        if (inc.status === 'RESOLVED' && inc.resolvedAt && inc.detectedAt) {
          resolvedDurationSum += inc.resolvedAt.getTime() - inc.detectedAt.getTime();
          resolvedCount += 1;
        }
      }

      res.status(200).json({
        success: true,
        data: {
          byStatus,
          bySeverity,
          resolvedCount,
          mttrMs: resolvedCount > 0 ? Math.round(resolvedDurationSum / resolvedCount) : null,
        },
      });
    }),
  );

  return router;
}
