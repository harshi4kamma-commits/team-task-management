import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

export interface AccessTokenPayload {
  sub: number; // user id
  email: string;
}

/** Signs a short-lived JWT access token. A random `jti` makes every issued
 *  token unique (distinct identity even when re-issued within the same second). */
export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.ACCESS_TOKEN_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL,
    jwtid: crypto.randomBytes(16).toString('hex'),
  } as jwt.SignOptions);
}

/** Verifies an access token; throws UNAUTHENTICATED on any failure. */
export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.ACCESS_TOKEN_SECRET) as jwt.JwtPayload;
    return { sub: Number(decoded.sub), email: String(decoded.email) };
  } catch {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Invalid or expired access token.');
  }
}

/** Generates a high-entropy opaque refresh token (raw value returned to client). */
export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('hex');
}

/** SHA-256 hash used to store/look up refresh tokens without persisting the raw value. */
export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

/** Computes an absolute expiry Date for a new refresh token. */
export function refreshTokenExpiry(): Date {
  return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}
