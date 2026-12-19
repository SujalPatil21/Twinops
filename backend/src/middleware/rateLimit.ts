import rateLimit from 'express-rate-limit';
import { getEnv } from '../config/env.js';

export function createAuthRateLimiter() {
  const env = getEnv();
  return rateLimit({
    windowMs: 60 * 1000,
    max: env.NODE_ENV === 'test' ? 200 : 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again shortly.',
      },
    },
  });
}

export function createMutationRateLimiter() {
  const env = getEnv();
  return rateLimit({
    windowMs: 60 * 1000,
    max: env.NODE_ENV === 'test' ? 500 : 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please slow down.',
      },
    },
  });
}
