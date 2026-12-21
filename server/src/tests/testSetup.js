import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { resetEvidenceBucket } from '../config/gridfs.js';

let mongoServer;

export const setupTestEnv = async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-only-jwt-secret-that-is-at-least-32-characters-long';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  process.env.COOKIE_SECURE = 'false';

  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await connectDatabase(uri);
  resetEvidenceBucket();
};

export const clearDatabase = async () => {
  if (mongoose.connection.readyState === 1) {
    const collections = await mongoose.connection.db.collections();
    for (const collection of collections) {
      await collection.deleteMany({});
    }
  }
};

export const teardownTestEnv = async () => {
  resetEvidenceBucket();
  await disconnectDatabase();
  if (mongoServer) {
    await mongoServer.stop();
  }
};
