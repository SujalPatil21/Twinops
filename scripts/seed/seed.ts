import { connectDatabase, disconnectDatabase } from '../../backend/src/config/db.js';
import { getEnv } from '../../backend/src/config/env.js';
import { logger } from '../../backend/src/config/logger.js';
import { seedDatabase } from '../../backend/src/modules/seed/seedService.js';

async function runSeed(): Promise<void> {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI);

  try {
    const result = await seedDatabase();
    logger.info(result, 'Database seed completed');
  } finally {
    await disconnectDatabase();
  }
}

void runSeed().catch((err) => {
  logger.error({ err }, 'Database seed failed');
  process.exit(1);
});
