import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { usersRepo, toPublicUser } from '../users/users.repo.js';
import { authService } from './auth.service.js';
import { loginSchema, registerSchema } from './auth.schemas.js';

const REFRESH_COOKIE = 'refreshToken';

// httpOnly keeps the refresh token out of JS (XSS-safe); SameSite=strict blocks
// CSRF; Secure is enabled in production (HTTPS). Path scopes it to auth routes.
function refreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, refreshCookieOptions());
}

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    const { email, password } = registerSchema.parse(req.body);
    const result = await authService.register(email, password);
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ user: result.user, accessToken: result.accessToken });
  },

  async login(req: Request, res: Response): Promise<void> {
    const { email, password } = loginSchema.parse(req.body);
    const result = await authService.login(email, password);
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({ user: result.user, accessToken: result.accessToken });
  },

  async refresh(req: Request, res: Response): Promise<void> {
    const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!token) {
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Missing refresh token.');
    }
    const result = await authService.refresh(token);
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({ accessToken: result.accessToken });
  },

  async logout(req: Request, res: Response): Promise<void> {
    const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    await authService.logout(token);
    res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: undefined });
    res.status(204).send();
  },

  // Protected route (behind requireAuth): returns the current user.
  async me(req: Request, res: Response): Promise<void> {
    const user = usersRepo.findById(req.user!.sub);
    if (!user) throw ApiError.unauthorized('UNAUTHENTICATED', 'User no longer exists.');
    res.status(200).json({ user: toPublicUser(user) });
  },
};
