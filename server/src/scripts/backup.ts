import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { logger } from '../config/logger.js';

dotenv.config();

async function runBackup() {
  await connectDB();
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database handle unavailable.');

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.resolve(process.cwd(), 'backups', timestamp);
  await fs.mkdir(backupDir, { recursive: true });

  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    const docs = await db.collection(col.name).find({}).toArray();
    await fs.writeFile(
      path.join(backupDir, `${col.name}.json`),
      JSON.stringify(docs, null, 2),
      'utf-8'
    );
    logger.info(`Backed up ${col.name}: ${docs.length} document(s)`);
  }

  logger.info(`Backup saved to ${backupDir}`);
  await disconnectDB();
}

runBackup().catch((err) => {
  logger.error('Backup failed', { error: err.message });
  process.exit(1);
});
