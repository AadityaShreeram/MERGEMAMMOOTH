import mongoose from 'mongoose';
import pino from 'pino';

const logger = pino();

export async function connect(uri) {
  await mongoose.connect(uri);
  logger.info('MongoDB connected');
}

const db = mongoose.connection;

export { db };
