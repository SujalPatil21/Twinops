import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { ApiSuccessResponse } from '@twinops/shared';
import { isDatabaseReady } from './config/db.js';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAnalyticsRouter } from './modules/analytics/analytics.routes.js';
import { createAssetRouter } from './modules/assets/asset.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createIncidentRouter } from './modules/incidents/incident.routes.js';
import { createSettingsRouter } from './modules/settings/settings.routes.js';
import { createSimulationRouter } from './modules/simulation/simulation.routes.js';

export interface HealthPayload {
  status: 'ok' | 'degraded';
  service: 'twinops-server';
  database: 'connected' | 'disconnected';
  timestamp: string;
}

export function createApp(): express.Express {
  const env = getEnv();
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== 'test',
    }),
  );

  const healthHandler = (_req: express.Request, res: express.Response<ApiSuccessResponse<HealthPayload>>) => {
    const dbReady = isDatabaseReady();
    res.status(200).json({
      success: true,
      data: {
        status: dbReady ? 'ok' : 'degraded',
        service: 'twinops-server',
        database: dbReady ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/assets', createAssetRouter());
  app.use('/api/v1/incidents', createIncidentRouter());
  app.use('/api/v1/simulation', createSimulationRouter());
  app.use('/api/v1/analytics', createAnalyticsRouter());
  app.use('/api/v1/settings', createSettingsRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
