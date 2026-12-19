import { Router } from 'express';
import { requireAuth, requireCsrfAndOrigin } from '../../middleware/auth.middleware.js';
import { createMutationRateLimiter } from '../../middleware/rateLimit.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  getIncidentController,
  listIncidentsController,
  updateIncidentController,
} from './incident.controller.js';

export function createIncidentRouter(): Router {
  const router = Router();
  const mutationLimiter = createMutationRateLimiter();

  router.use(requireAuth);

  router.get('/', asyncHandler(listIncidentsController));
  router.get('/:id', asyncHandler(getIncidentController));
  router.patch(
    '/:id',
    mutationLimiter,
    requireCsrfAndOrigin,
    asyncHandler(updateIncidentController),
  );

  return router;
}
