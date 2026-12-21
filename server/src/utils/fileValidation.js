import path from 'path';
import { ALLOWED_EVIDENCE_TYPES, ALLOWED_EXTENSIONS } from './constants.js';
import { AppError } from './AppError.js';

export const sanitizeFilename = (filename) => {
  if (!filename || typeof filename !== 'string') return 'evidence-file.bin';
  // Strip directory paths and null bytes
  const base = path.basename(filename.replace(/\0/g, ''));
  // Keep only safe characters
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  const trimmed = cleaned.slice(0, 180);
  if (!trimmed || trimmed === '.' || trimmed === '..') return 'evidence-file.txt';
  return trimmed;
};

// Lightweight magic-byte/content verification to guard against mismatched MIME spoofing
const hasValidMagicSignature = (buffer, mimeType) => {
  if (!buffer || buffer.length === 0) return false;

  if (mimeType === 'image/png') {
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(pngSig);
  }
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType === 'application/json') {
    try {
      JSON.parse(buffer.toString('utf8'));
      return true;
    } catch {
      return false;
    }
  }
  // For plain text/log/csv files, reject obvious binary payloads containing null bytes
  if (mimeType.startsWith('text/')) {
    const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
    return !sample.includes(0x00);
  }

  return false;
};

export const validateEvidenceFile = (file) => {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError('A non-empty evidence file is required.', 400, 'EMPTY_FILE');
  }

  const sanitizedName = sanitizeFilename(file.originalname);
  const ext = path.extname(sanitizedName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new AppError(
      `File extension "${ext || 'none'}" is not permitted. Allowed types: ${ALLOWED_EXTENSIONS.join(', ')}`,
      400,
      'INVALID_FILE_EXTENSION'
    );
  }

  const mimeType = (file.mimetype || '').toLowerCase();
  const allowedExtsForMime = ALLOWED_EVIDENCE_TYPES[mimeType];
  if (!allowedExtsForMime || !allowedExtsForMime.includes(ext)) {
    throw new AppError(
      `File MIME type "${mimeType}" does not match extension "${ext}" or is not permitted.`,
      400,
      'INVALID_MIME_TYPE'
    );
  }

  if (!hasValidMagicSignature(file.buffer, mimeType)) {
    throw new AppError(
      'Uploaded file content does not match its declared file type signature.',
      400,
      'INVALID_FILE_CONTENT'
    );
  }

  return {
    sanitizedName,
    ext,
    mimeType,
  };
};
