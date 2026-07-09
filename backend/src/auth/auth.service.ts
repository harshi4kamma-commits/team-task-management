import { ApiError } from '../utils/errors.js';
import { usersRepo, toPublicUser, type PublicUser } from '../users/users.repo.js';
import { refreshTokensRepo } from './refreshTokens.repo.js';
import { hashPassword, verifyPassword } from './password.js';
import {
  generateRefreshToken,
  hashToken,
  refreshTokenExpiry,
  signAccessToken,
} from './tokens.js';

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string; // raw value — controller sets it as an httpOnly cookie
}

function issueTokensFor(user: { id: number; email: string }): AuthResult {
  const accessToken = signAccessToken({ sub: user.id, email: user.email });
  const refreshToken = generateRefreshToken();
  refreshTokensRepo.create(user.id, hashToken(refreshToken), refreshTokenExpiry());
  return { user: toPublicUser(user), accessToken, refreshToken };
}

export const authService = {
  async register(email: string, password: string): Promise<AuthResult> {
    if (usersRepo.findByEmail(email)) {
      throw ApiError.conflict('EMAIL_TAKEN', 'That email is already registered.');
    }
    const passwordHash = await hashPassword(password);
    const user = usersRepo.create(email, passwordHash);
    return issueTokensFor(user);
  },

  async login(email: string, password: string): Promise<AuthResult> {
    const user = usersRepo.findByEmail(email);
    // Always run a hash comparison to keep timing consistent and avoid leaking
    // whether the email exists (user enumeration). Same error either way.
    const ok = user
      ? await verifyPassword(password, user.password_hash)
      : await verifyPassword(password, '$2a$12$'.padEnd(60, '.'));
    if (!user || !ok) {
      throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    return issueTokensFor(user);
  },

  /**
   * Rotates a refresh token. Verifies the presented token, then:
   *  - if it is unknown/expired → reject (401)
   *  - if it was already revoked → treat as reuse of a stolen token: revoke the
   *    user's whole token family and reject
   *  - otherwise revoke it and issue a fresh access + refresh token
   */
  async refresh(rawToken: string): Promise<AuthResult> {
    const row = refreshTokensRepo.findByHash(hashToken(rawToken));
    if (!row) {
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Invalid refresh token.');
    }

    if (row.revoked) {
      // Reuse of an already-rotated token → likely theft. Kill all sessions.
      refreshTokensRepo.revokeAllForUser(row.user_id);
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Refresh token has been revoked.');
    }

    if (new Date(row.expires_at).getTime() < Date.now()) {
      refreshTokensRepo.revoke(row.id);
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Refresh token has expired.');
    }

    const user = usersRepo.findById(row.user_id);
    if (!user) {
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Invalid refresh token.');
    }

    // Rotate: revoke the presented token, issue a new pair.
    refreshTokensRepo.revoke(row.id);
    return issueTokensFor(user);
  },

  /** Revokes the presented refresh token (logout). Idempotent/safe if unknown. */
  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const row = refreshTokensRepo.findByHash(hashToken(rawToken));
    if (row && !row.revoked) refreshTokensRepo.revoke(row.id);
  },
};
