import { Readable } from 'stream';
import mongoose from 'mongoose';
import { getEvidenceBucket } from '../config/gridfs.js';

export const uploadBufferToGridFS = ({ buffer, filename, mimeType, metadata = {} }) => {
  return new Promise((resolve, reject) => {
    const bucket = getEvidenceBucket();
    const readable = Readable.from(buffer);

    const uploadStream = bucket.openUploadStream(filename, {
      contentType: mimeType,
      metadata,
    });

    uploadStream.on('error', (err) => reject(err));
    uploadStream.on('finish', () => {
      resolve(uploadStream.id.toString());
    });

    readable.pipe(uploadStream);
  });
};

export const readBufferFromGridFS = (storageRef) => {
  return new Promise((resolve, reject) => {
    if (!mongoose.Types.ObjectId.isValid(storageRef)) {
      reject(new Error('Invalid storage reference ID'));
      return;
    }

    const bucket = getEvidenceBucket();
    const fileId = new mongoose.Types.ObjectId(storageRef);
    const chunks = [];

    const downloadStream = bucket.openDownloadStream(fileId);
    downloadStream.on('data', (chunk) => chunks.push(chunk));
    downloadStream.on('error', (err) => reject(err));
    downloadStream.on('end', () => resolve(Buffer.concat(chunks)));
  });
};

export const openEvidenceDownloadStream = (storageRef) => {
  if (!mongoose.Types.ObjectId.isValid(storageRef)) {
    throw new Error('Invalid storage reference ID');
  }
  const bucket = getEvidenceBucket();
  return bucket.openDownloadStream(new mongoose.Types.ObjectId(storageRef));
};

export const deleteFromGridFS = async (storageRef) => {
  if (!mongoose.Types.ObjectId.isValid(storageRef)) return;
  const bucket = getEvidenceBucket();
  await bucket.delete(new mongoose.Types.ObjectId(storageRef));
};
