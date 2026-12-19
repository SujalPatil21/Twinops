import type { CookieOptions, Response } from 'express';
import type { ApiSuccessResponse, OperatorDTO } from '@twinops/shared';
import { getEnv } from '../../config/env.js';
import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import { recordAudit } from '../audit/audit.service.js';
import { loginSchema } from './auth.schema.js';
import { authenticateOperator } from './auth.service.js';

let sessionDisconnectHandler: ((operatorId: string) => void) | null = null;

export function registerSessionDisconnectHandler(handler: (operatorId: string) => void): void {
  sessionDisconnectHandler = handler;
}

function getAuthCookieOptions(): CookieOptions {
  const env = getEnv();
  return {
    httpOnly: true,
    sameSite: env.COOKIE_SAME_SITE,
    secure: env.COOKIE_SECURE,
    path: '/',
    maxAge: 4 * 60 * 60 * 1000,
  };
}

function getCsrfCookieOptions(): CookieOptions {
  const env = getEnv();
  return {
    httpOnly: false,
    sameSite: env.COOKIE_SAME_SITE,
    secure: env.COOKIE_SECURE,
    path: '/',
    maxAge: 4 * 60 * 60 * 1000,
  };
}

export async function loginController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<{ operator: OperatorDTO }>>,
): Promise<void> {
  const input = loginSchema.parse(req.body);
  const result = await authenticateOperator(input.email, input.password);

  res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
  res.cookie(CSRF_COOKIE_NAME, result.csrfToken, getCsrfCookieOptions());

  res.status(200).json({
    success: true,
    data: { operator: result.operator },
  });
}

export function meController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<{ operator: OperatorDTO }>>,
): void {
  res.status(200).json({
    success: true,
    data: { operator: req.operator! },
  });
}

export async function logoutController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<{ loggedOut: true }>>,
): Promise<void> {
  const operatorId = req.operator?.id;

  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });

  if (operatorId) {
    sessionDisconnectHandler?.(operatorId);
    await recordAudit({
      actorId: operatorId,
      actorType: 'OPERATOR',
      action: 'AUTH_LOGOUT',
      entityType: 'AUTH',
      entityId: operatorId,
    });
  }

  res.status(200).json({
    success: true,
    data: { loggedOut: true },
  });
}
