import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  ACCOUNT_STATUS,
  AUDIT_ACTIONS,
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  ROLES,
} from '../utils/constants.js';
import { generateRandomToken } from '../utils/crypto.js';
import { recordAuditEvent } from '../services/auditService.js';

const issueAuthCookies = (res, userId) => {
  const token = jwt.sign({ sub: userId.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

  const csrfToken = generateRandomToken(24);
  const maxAgeMs = 8 * 60 * 60 * 1000;

  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    maxAge: maxAgeMs,
  });

  // Readable by frontend JS so it can send matching X-CSRF-Token header
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    maxAge: maxAgeMs,
  });

  return { token, csrfToken };
};

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email address already exists.', 409, 'EMAIL_EXISTS');
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  // Public registration MUST always assign the lowest-privilege Investigator role
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: ROLES.INVESTIGATOR,
    status: ACCOUNT_STATUS.ACTIVE,
  });

  await recordAuditEvent({
    actorId: user._id,
    action: AUDIT_ACTIONS.USER_REGISTERED,
    entityType: 'user',
    entityId: user._id,
    entityCode: user.email,
    metadata: { role: user.role },
  });

  const { csrfToken } = issueAuthCookies(res, user._id);

  res.status(201).json({
    success: true,
    data: {
      user: user.toSafeJSON(),
      csrfToken,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new AppError(
      'This account has been deactivated. Please contact an administrator.',
      403,
      'ACCOUNT_INACTIVE'
    );
  }

  await recordAuditEvent({
    actorId: user._id,
    action: AUDIT_ACTIONS.USER_LOGIN,
    entityType: 'user',
    entityId: user._id,
    entityCode: user.email,
    metadata: {},
  });

  const { csrfToken } = issueAuthCookies(res, user._id);

  res.status(200).json({
    success: true,
    data: {
      user: user.toSafeJSON(),
      csrfToken,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    await recordAuditEvent({
      actorId: req.user._id,
      action: AUDIT_ACTIONS.USER_LOGOUT,
      entityType: 'user',
      entityId: req.user._id,
      entityCode: req.user.email,
      metadata: {},
    });
  }

  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  });

  res.status(200).json({
    success: true,
    data: { message: 'Logged out successfully.' },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
      csrfToken: req.cookies?.[CSRF_COOKIE_NAME] || null,
    },
  });
});
