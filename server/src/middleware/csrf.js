import env from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../utils/constants.js';
import { timingSafeStringEqual } from '../utils/crypto.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Double-submit cookie CSRF protection + Origin validation for cookie-authenticated
 * state-changing requests. Requests using explicit Bearer tokens (e.g. non-browser API clients)
 * without a session cookie are exempt from browser CSRF checks.
 */
export const csrfProtection = (req, _res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  // Skip CSRF for unauthenticated login/register routes (still origin-checked if Origin present)
  const origin = req.headers.origin;
  if (origin && !env.clientOrigins.includes(origin)) {
    return next(new AppError('Request origin is not permitted.', 403, 'INVALID_ORIGIN'));
  }

  const isAuthEntry =
    req.path === '/api/auth/login' ||
    req.path === '/api/auth/register' ||
    req.path === '/auth/login' ||
    req.path === '/auth/register';

  const hasSessionCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME]);
  if (isAuthEntry || !hasSessionCookie) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME];

  if (!cookieToken || !headerToken || !timingSafeStringEqual(cookieToken, headerToken)) {
    return next(new AppError('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'));
  }

  return next();
};
