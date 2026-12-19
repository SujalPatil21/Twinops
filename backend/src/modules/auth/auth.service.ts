import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { OperatorDTO } from '@twinops/shared';
import { getEnv } from '../../config/env.js';
import { UnauthorizedError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { UserModel } from './user.model.js';

export interface JwtPayload {
  sub: string;
  email: string;
  role: 'OPERATOR';
  jti: string;
}

export interface LoginResult {
  operator: OperatorDTO;
  token: string;
  csrfToken: string;
}

export function signOperatorToken(operator: OperatorDTO): string {
  const env = getEnv();
  const payload: JwtPayload = {
    sub: operator.id,
    email: operator.email,
    role: operator.role,
    jti: crypto.randomUUID(),
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyOperatorToken(token: string): JwtPayload {
  const env = getEnv();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    if (!decoded.sub || !decoded.email || decoded.role !== 'OPERATOR') {
      throw new UnauthorizedError('Invalid session token');
    }
    return decoded;
  } catch {
    throw new UnauthorizedError('Session expired or invalid');
  }
}

export async function authenticateOperator(
  email: string,
  password: string,
): Promise<LoginResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail });

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const operator: OperatorDTO = {
    id: user.id,
    email: user.email,
    role: user.role,
  };

  const token = signOperatorToken(operator);
  const csrfToken = crypto.randomBytes(24).toString('hex');

  await recordAudit({
    actorId: operator.id,
    actorType: 'OPERATOR',
    action: 'AUTH_LOGIN',
    entityType: 'AUTH',
    entityId: operator.id,
    context: { email: operator.email },
  });

  return { operator, token, csrfToken };
}
