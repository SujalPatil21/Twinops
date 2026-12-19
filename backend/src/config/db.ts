import mongoose from 'mongoose';
import { logger } from './logger.js';

export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  const connection = await mongoose.connect(uri);
  logger.info({ dbName: connection.connection.name }, 'Connected to MongoDB');
  return connection;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}
