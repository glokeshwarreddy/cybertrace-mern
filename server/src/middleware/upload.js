import multer from 'multer';
import env from '../config/env.js';

const storage = multer.memoryStorage();

export const evidenceUpload = multer({
  storage,
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
    files: 1,
    fields: 10,
  },
});
