import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAssetSchema } from '../../src/modules/assets/asset.schema.js';
import { signOperatorToken, verifyOperatorToken } from '../../src/modules/auth/auth.service.js';

describe('Auth, CSRF, and Asset schema validation', () => {
  const app = createApp();

  it('signs and verifies operator JWT tokens', () => {
    const token = signOperatorToken({
      id: '507f1f77bcf86cd799439011',
      email: 'operator@twinops.local',
      role: 'OPERATOR',
    });
    const decoded = verifyOperatorToken(token);
    expect(decoded.email).toBe('operator@twinops.local');
    expect(decoded.role).toBe('OPERATOR');
  });

  it('rejects tampered JWT tokens', () => {
    expect(() => verifyOperatorToken('invalid.jwt.token')).toThrow();
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    const meRes = await request(app).get('/api/v1/auth/me');
    expect(meRes.status).toBe(401);

    const assetsRes = await request(app).get('/api/v1/assets');
    expect(assetsRes.status).toBe(401);
  });

  it('rejects mutating requests missing CSRF token when authenticated', async () => {
    const token = signOperatorToken({
      id: '507f1f77bcf86cd799439011',
      email: 'operator@twinops.local',
      role: 'OPERATOR',
    });

    const res = await request(app)
      .post('/api/v1/assets')
      .set('Cookie', [`twinops_token=${token}`])
      .send({ code: 'RACK-09' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects invalid threshold ordering and unknown metrics in createAssetSchema', () => {
    const invalidOrder = createAssetSchema.safeParse({
      code: 'RACK-09',
      name: 'Compute Rack 09',
      type: 'SERVER',
      zone: 'A',
      slot: 'A-RACK-09',
      thresholds: {
        cpuPct: { direction: 'HIGH_IS_BAD', warning: 95, critical: 80, unit: '%' },
      },
    });
    expect(invalidOrder.success).toBe(false);

    const unknownMetric = createAssetSchema.safeParse({
      code: 'RACK-09',
      name: 'Compute Rack 09',
      type: 'SERVER',
      zone: 'A',
      slot: 'A-RACK-09',
      thresholds: {
        fanRpm: { direction: 'LOW_IS_BAD', warning: 1200, critical: 800, unit: 'RPM' },
      },
    });
    expect(unknownMetric.success).toBe(false);
  });
});
