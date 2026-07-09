import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/errors.js';
import { verifyAccessToken } from '../auth/tokens.js';

/**
 * Protects routes: requires a valid `Authorization: Bearer <access token>`.
 * Attaches the decoded payload to `req.user`.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Authentication required.');
  }
  const token = header.slice('Bearer '.length).trim();
  req.user = verifyAccessToken(token); // throws UNAUTHENTICATED if invalid/expired
  next();
}
