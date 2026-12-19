import { Router } from 'express';
import { requireAuth, requireCsrfAndOrigin } from '../../middleware/auth.middleware.js';
import { createMutationRateLimiter } from '../../middleware/rateLimit.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  createAssetController,
  deleteAssetController,
  getAssetController,
  getAssetImpactController,
  getAssetTelemetryController,
  listAssetsController,
  updateAssetController,
} from './asset.controller.js';

export function createAssetRouter(): Router {
  const router = Router();
  const mutationLimiter = createMutationRateLimiter();

  router.use(requireAuth);

  router.get('/', asyncHandler(listAssetsController));
  router.post('/', mutationLimiter, requireCsrfAndOrigin, asyncHandler(createAssetController));
  router.get('/:id', asyncHandler(getAssetController));
  router.get('/:id/telemetry', asyncHandler(getAssetTelemetryController));
  router.get('/:id/impact', asyncHandler(getAssetImpactController));
  router.patch('/:id', mutationLimiter, requireCsrfAndOrigin, asyncHandler(updateAssetController));
  router.delete('/:id', mutationLimiter, requireCsrfAndOrigin, asyncHandler(deleteAssetController));

  return router;
}
