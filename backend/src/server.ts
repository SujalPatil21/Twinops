import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { simulationScheduler } from './jobs/simulationScheduler.js';
import { initSocketGateway } from './sockets/socketGateway.js';

async function bootstrap(): Promise<void> {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI);

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocketGateway(httpServer);

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, origin: env.CLIENT_ORIGIN }, 'TwinOps server listening');
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Shutting down TwinOps server');
    await simulationScheduler.stop();
    io.close();
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap().catch((err) => {
  logger.error({ err }, 'Failed to start TwinOps server');
  process.exit(1);
});
