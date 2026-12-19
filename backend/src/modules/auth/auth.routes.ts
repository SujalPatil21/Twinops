import { Router } from 'express';
import { requireAuth, requireCsrfAndOrigin } from '../../middleware/auth.middleware.js';
import { createAuthRateLimiter } from '../../middleware/rateLimit.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { loginController, logoutController, meController } from './auth.controller.js';

export function createAuthRouter(): Router {
  const router = Router();
  const authLimiter = createAuthRateLimiter();

  router.post('/login', authLimiter, asyncHandler(loginController));
  router.get('/me', requireAuth, meController);
  router.post('/logout', requireAuth, requireCsrfAndOrigin, asyncHandler(logoutController));

  return router;
}
