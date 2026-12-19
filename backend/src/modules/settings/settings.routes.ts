import { Router, type Response } from 'express';
import { z } from 'zod';
import type { ApiSuccessResponse } from '@twinops/shared';
import { simulationScheduler } from '../../jobs/simulationScheduler.js';
import {
  requireAuth,
  requireCsrfAndOrigin,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import { createMutationRateLimiter } from '../../middleware/rateLimit.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { recordAudit } from '../audit/audit.service.js';
import { SettingsModel } from './settings.model.js';

const updateSettingsSchema = z.object({
  simulationIntervalMs: z.coerce.number().int().min(2000).max(30000),
});

export interface SettingsDTO {
  simulationIntervalMs: number;
  updatedAt: string;
}

export function createSettingsRouter(): Router {
  const router = Router();
  const mutationLimiter = createMutationRateLimiter();

  router.use(requireAuth);

  router.get(
    '/',
    asyncHandler(async (_req, res: Response<ApiSuccessResponse<SettingsDTO>>) => {
      const doc = await SettingsModel.findOneAndUpdate(
        { key: 'singleton' },
        { $setOnInsert: { key: 'singleton', simulationIntervalMs: 5000 } },
        { upsert: true, new: true },
      );

      res.status(200).json({
        success: true,
        data: {
          simulationIntervalMs: doc.simulationIntervalMs,
          updatedAt: doc.updatedAt.toISOString(),
        },
      });
    }),
  );

  router.patch(
    '/',
    mutationLimiter,
    requireCsrfAndOrigin,
    asyncHandler(async (req: AuthenticatedRequest, res: Response<ApiSuccessResponse<SettingsDTO>>) => {
      const input = updateSettingsSchema.parse(req.body);
      const doc = await SettingsModel.findOneAndUpdate(
        { key: 'singleton' },
        { $set: { simulationIntervalMs: input.simulationIntervalMs } },
        { upsert: true, new: true },
      );

      await simulationScheduler.setIntervalMs(doc.simulationIntervalMs);

      await recordAudit({
        actorId: req.operator!.id,
        actorType: 'OPERATOR',
        action: 'SETTINGS_UPDATED',
        entityType: 'SETTINGS',
        entityId: 'singleton',
        context: { simulationIntervalMs: doc.simulationIntervalMs },
      });

      res.status(200).json({
        success: true,
        data: {
          simulationIntervalMs: doc.simulationIntervalMs,
          updatedAt: doc.updatedAt.toISOString(),
        },
      });
    }),
  );

  return router;
}
