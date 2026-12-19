import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { OperatorDTO } from '@twinops/shared';
import { getEnv } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { verifyOperatorToken } from '../modules/auth/auth.service.js';

export const AUTH_COOKIE_NAME = 'twinops_token';
export const CSRF_COOKIE_NAME = 'twinops_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export interface AuthenticatedRequest extends Request {
  operator?: OperatorDTO;
  tokenJti?: string;
}

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  if (!token) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  try {
    const payload = verifyOperatorToken(token);
    req.operator = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
    req.tokenJti = payload.jti;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireCsrfAndOrigin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const env = getEnv();
  const origin = req.headers.origin;
  if (origin && origin !== env.CLIENT_ORIGIN) {
    next(new ForbiddenError('Origin not allowed'));
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.headers[CSRF_HEADER_NAME] as string | undefined;

  if (!cookieToken || !headerToken) {
    next(new ForbiddenError('Missing CSRF token'));
    return;
  }

  const cookieBuf = Buffer.from(cookieToken);
  const headerBuf = Buffer.from(headerToken);
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    next(new ForbiddenError('Invalid CSRF token'));
    return;
  }

  next();
}
