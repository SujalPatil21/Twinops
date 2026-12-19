import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { getEnv } from '../../src/config/env.js';
import { simulationScheduler } from '../../src/jobs/simulationScheduler.js';
import { AssetModel } from '../../src/modules/assets/asset.model.js';
import { UserModel } from '../../src/modules/auth/user.model.js';
import { IncidentModel } from '../../src/modules/incidents/incident.model.js';
import { seedDatabase } from '../../src/modules/seed/seedService.js';
import { TelemetryModel } from '../../src/modules/telemetry/telemetry.model.js';

let mongoAvailable = false;

beforeAll(async () => {
  try {
    const env = getEnv();
    await mongoose.connect(env.MONGODB_TEST_URI, { serverSelectionTimeoutMS: 8000 });
    mongoAvailable = true;
    await Promise.all([
      UserModel.deleteMany({}),
      AssetModel.deleteMany({}),
      IncidentModel.deleteMany({}),
      TelemetryModel.deleteMany({}),
    ]);
  } catch {
    mongoAvailable = false;
  }
});

afterAll(async () => {
  await simulationScheduler.reset();
  if (mongoAvailable) {
    await Promise.all([
      UserModel.deleteMany({}),
      AssetModel.deleteMany({}),
      IncidentModel.deleteMany({}),
      TelemetryModel.deleteMany({}),
    ]);
    await mongoose.disconnect();
  }
});

describe('Simulation, Incident Lifecycle, Deduplication & Analytics integration', () => {
  it('executes COOL-01 failure scenario, deduplicates, blocks unresolved close, recovers, and resolves', async (ctx) => {
    if (!mongoAvailable) {
      ctx.skip();
      return;
    }

    const app = createApp();
    await seedDatabase({
      demoEmail: 'operator@twinops.local',
      demoPassword: 'TestPassword!123',
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@twinops.local', password: 'TestPassword!123' });
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const csrfCookie = cookies.find((c) => c.startsWith('twinops_csrf='));
    const csrfToken = csrfCookie?.split(';')[0]?.split('=')[1] ?? '';

    const cool01 = await AssetModel.findOne({ code: 'COOL-01' });
    expect(cool01).not.toBeNull();

    // Inject COOLING_FAILURE on COOL-01
    const injectRes = await request(app)
      .post('/api/v1/simulation/faults')
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken)
      .send({ assetId: cool01!.id, faultType: 'COOLING_FAILURE' });
    expect(injectRes.status).toBe(200);
    expect(injectRes.body.data.activeFaults).toHaveLength(1);

    // Run 3 deterministic ticks under generation 1
    await simulationScheduler.executeTick(0);
    await simulationScheduler.executeTick(0);
    await simulationScheduler.executeTick(0);

    // Exactly 1 open incident for COOL-01, deduplicated across ticks
    const incidentsRes = await request(app)
      .get('/api/v1/incidents?isOpen=true')
      .set('Cookie', cookies);
    expect(incidentsRes.status).toBe(200);
    expect(incidentsRes.body.data).toHaveLength(1);
    const incident = incidentsRes.body.data[0];
    expect(incident.assetId).toBe(cool01!.id);
    expect(incident.severity).toBe('CRITICAL');
    expect(incident.count).toBeGreaterThanOrEqual(2);
    expect(incident.impactedAssetIds).toHaveLength(4); // RACK-01..04

    // Acknowledge -> Investigate
    const ackRes = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken)
      .send({ status: 'ACKNOWLEDGED' });
    expect(ackRes.status).toBe(200);

    // Attempt resolve while fault still active -> 409 Conflict
    const earlyResolve = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken)
      .send({ status: 'RESOLVED', resolutionNote: 'Attempting early resolve' });
    expect(earlyResolve.status).toBe(409);

    // Clear fault and run 3 normal ticks to satisfy recovery
    const clearRes = await request(app)
      .delete(`/api/v1/simulation/faults/${cool01!.id}`)
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken);
    expect(clearRes.status).toBe(200);

    await simulationScheduler.executeTick(0);
    await simulationScheduler.executeTick(0);
    await simulationScheduler.executeTick(0);

    // Missing note -> 400
    const noNoteRes = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken)
      .send({ status: 'RESOLVED', resolutionNote: '   ' });
    expect(noNoteRes.status).toBe(400);

    // Valid resolve -> 200
    const resolveRes = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set('Cookie', cookies)
      .set('x-csrf-token', csrfToken)
      .send({ status: 'RESOLVED', resolutionNote: 'Cooling airflow restored and verified.' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('RESOLVED');
    expect(resolveRes.body.data.isOpen).toBe(false);

    // Analytics reflects persisted data
    const overviewRes = await request(app).get('/api/v1/analytics/overview').set('Cookie', cookies);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.totalAssets).toBe(19);
    expect(overviewRes.body.data.openIncidents).toBe(0);
  });
});
