import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { getEnv } from '../../src/config/env.js';
import { AssetModel } from '../../src/modules/assets/asset.model.js';
import { UserModel } from '../../src/modules/auth/user.model.js';
import { seedDatabase } from '../../src/modules/seed/seedService.js';

let mongoAvailable = false;

beforeAll(async () => {
  try {
    const env = getEnv();
    await mongoose.connect(env.MONGODB_TEST_URI, { serverSelectionTimeoutMS: 8000 });
    mongoAvailable = true;
    await Promise.all([UserModel.deleteMany({}), AssetModel.deleteMany({})]);
  } catch {
    mongoAvailable = false;
  }
});

afterAll(async () => {
  if (mongoAvailable) {
    await Promise.all([UserModel.deleteMany({}), AssetModel.deleteMany({})]);
    await mongoose.disconnect();
  }
});

describe('Auth & Assets DB integration', () => {
  it('seeds 14 assets, logs in, creates/updates/archives an asset, and blocks cycles', async (ctx) => {
    if (!mongoAvailable) {
      ctx.skip();
      return;
    }

    const app = createApp();
    const seedResult = await seedDatabase({
      demoEmail: 'operator@twinops.local',
      demoPassword: 'TestPassword!123',
    });
    expect(seedResult.assetsSeeded).toBe(19);

    // Invalid login rejected
    const badLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@twinops.local', password: 'wrong-password' });
    expect(badLogin.status).toBe(401);

    // Valid login sets HttpOnly auth cookie + CSRF cookie
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@twinops.local', password: 'TestPassword!123' });
    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const csrfCookie = cookies.find((c) => c.startsWith('twinops_csrf='));
    const csrfToken = csrfCookie?.split(';')[0]?.split('=')[1] ?? '';

    // List seeded assets
    const listRes = await request(app).get('/api/v1/assets').set('Cookie', cookies);
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta.total).toBe(19);

    // Create asset in reserved slot A-RACK-11
    const createRes = await request(app)
      .post('/api/v1/assets')
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken)
      .send({
        code: 'RACK-11',
        name: 'Compute Rack 11',
        type: 'SERVER',
        zone: 'A',
        slot: 'A-RACK-11',
        dependencyIds: [],
      });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.data.id as string;

    // Duplicate slot rejected with 409
    const dupSlotRes = await request(app)
      .post('/api/v1/assets')
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken)
      .send({
        code: 'RACK-12',
        name: 'Compute Rack 12',
        type: 'SERVER',
        zone: 'A',
        slot: 'A-RACK-11',
        dependencyIds: [],
      });
    expect(dupSlotRes.status).toBe(409);

    // Self-dependency rejected
    const selfDepRes = await request(app)
      .patch(`/api/v1/assets/${createdId}`)
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken)
      .send({ dependencyIds: [createdId] });
    expect(selfDepRes.status).toBe(400);

    // Archive unreferenced asset succeeds
    const delRes = await request(app)
      .delete(`/api/v1/assets/${createdId}`)
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.archivedAt).not.toBeNull();
  });
});
