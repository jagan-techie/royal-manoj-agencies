import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

export async function connectDB(uri = env.mongoUri): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });
  logger.info('MongoDB connected successfully');
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
