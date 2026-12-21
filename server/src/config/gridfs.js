import mongoose from 'mongoose';

let bucketInstance = null;
let bucketConnectionId = null;

export const getEvidenceBucket = () => {
  const conn = mongoose.connection;
  if (!conn || conn.readyState !== 1 || !conn.db) {
    throw new Error('Database connection is not ready for GridFS operations.');
  }

  // Recreate bucket if mongoose reconnected to a different db instance (e.g., tests)
  if (!bucketInstance || bucketConnectionId !== conn.id) {
    bucketInstance = new mongoose.mongo.GridFSBucket(conn.db, {
      bucketName: 'evidence_files',
    });
    bucketConnectionId = conn.id;
  }

  return bucketInstance;
};

export const resetEvidenceBucket = () => {
  bucketInstance = null;
  bucketConnectionId = null;
};
