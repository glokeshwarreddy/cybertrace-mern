import dotenv from 'dotenv';

dotenv.config();

const parseNumber = (value, fallback) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: parseNumber(process.env.PORT, 5000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cybertrace',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  cookieSecure:
    process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  cookieSameSite: process.env.COOKIE_SAME_SITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax'),
  maxUploadSizeMb: parseNumber(process.env.MAX_UPLOAD_SIZE_MB, 10),
  rateLimitWindowMs: parseNumber(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMax: parseNumber(process.env.RATE_LIMIT_MAX, 300),
  authRateLimitMax: parseNumber(process.env.AUTH_RATE_LIMIT_MAX, 25),
};

export const validateEnv = () => {
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    if (env.isProduction) {
      throw new Error('JWT_SECRET must be configured and at least 32 characters long in production.');
    }
    if (!env.jwtSecret) {
      throw new Error('JWT_SECRET environment variable is required.');
    }
  }
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }
};

export default env;
