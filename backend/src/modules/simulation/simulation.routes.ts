import { Router, type Response } from 'express';
import { z } from 'zod';
import type { ApiSuccessResponse, SimulationStatusDTO } from '@twinops/shared';
import { simulationScheduler } from '../../jobs/simulationScheduler.js';
import {
  requireAuth,
  requireCsrfAndOrigin,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import { createMutationRateLimiter } from '../../middleware/rateLimit.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const injectFaultSchema = z.object({
  assetId: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid asset ID'),
  faultType: z.enum([
    'TEMPERATURE_SPIKE',
    'COOLING_FAILURE',
    'POWER_FAILURE',
    'NETWORK_FAILURE',
  ]),
  severity: z.enum(['WARNING', 'CRITICAL']).optional(),
});

const presetSchema = z.object({
  preset: z.enum([
    'NORMAL_OPERATIONS',
    'DEGRADED_INFRASTRUCTURE',
    'MULTI_SYSTEM_FAILURE',
    'RECOVERY',
  ]),
});

const assetParamSchema = z.object({
  assetId: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid asset ID'),
});

export function createSimulationRouter(): Router {
  const router = Router();
  const mutationLimiter = createMutationRateLimiter();

  router.use(requireAuth);

  router.get('/status', (_req, res: Response<ApiSuccessResponse<SimulationStatusDTO>>) => {
    res.status(200).json({ success: true, data: simulationScheduler.getStatus() });
  });

  router.post(
    '/start',
    mutationLimiter,
    requireCsrfAndOrigin,
    asyncHandler(async (req: AuthenticatedRequest, res: Response<ApiSuccessResponse<SimulationStatusDTO>>) => {
      const status = await simulationScheduler.start(req.operator!.id);
      res.status(200).json({ success: true, data: status });
    }),
  );

  router.post(
    '/stop',
    mutationLimiter,
    requireCsrfAndOrigin,
    asyncHandler(async (req: AuthenticatedRequest, res: Response<ApiSuccessResponse<SimulationStatusDTO>>) => {
      const status = await simulationScheduler.stop(req.operator!.id);
      res.status(200).json({ success: true, data: status });
    }),
  );

  router.post(
    '/faults',
    mutationLimiter,
    requireCsrfAndOrigin,
    asyncHandler(async (req: AuthenticatedRequest, res: Response<ApiSuccessResponse<SimulationStatusDTO>>) => {
      const input = injectFaultSchema.parse(req.body);
      const status = await simulationScheduler.injectFault(
        input.assetId,
        input.faultType,
        req.operator!.id,
        input.severity,
      );
      res.status(200).json({ success: true, data: status });
    }),
  );

  router.post(
    '/preset',
    mutationLimiter,
    requireCsrfAndOrigin,
    asyncHandler(
      async (
        req: AuthenticatedRequest,
        res: Response<
          ApiSuccessResponse<{
            status: SimulationStatusDTO;
            appliedCount: number;
            skippedCodes: string[];
          }>
        >,
      ) => {
        const { preset } = presetSchema.parse(req.body);
        const result = await simulationScheduler.applyPreset(preset, req.operator!.id);
        res.status(200).json({ success: true, data: result });
      },
    ),
  );

  router.delete(
    '/faults/:assetId',
    mutationLimiter,
    requireCsrfAndOrigin,
    asyncHandler(async (req: AuthenticatedRequest, res: Response<ApiSuccessResponse<SimulationStatusDTO>>) => {
      const { assetId } = assetParamSchema.parse(req.params);
      const status = await simulationScheduler.clearFault(assetId, req.operator!.id);
      res.status(200).json({ success: true, data: status });
    }),
  );

  router.post(
    '/reset',
    mutationLimiter,
    requireCsrfAndOrigin,
    asyncHandler(async (req: AuthenticatedRequest, res: Response<ApiSuccessResponse<SimulationStatusDTO>>) => {
      const status = await simulationScheduler.reset(req.operator!.id);
      res.status(200).json({ success: true, data: status });
    }),
  );

  return router;
}
