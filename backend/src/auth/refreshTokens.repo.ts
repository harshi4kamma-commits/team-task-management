import { db } from '../db/index.js';

export interface RefreshTokenRow {
  id: number;
  user_id: number;
  token_hash: string;
  expires_at: string;
  revoked: number;
  created_at: string;
}

const insertStmt = db.prepare(
  'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
);
const byHashStmt = db.prepare('SELECT * FROM refresh_tokens WHERE token_hash = ?');
const revokeStmt = db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?');
const revokeAllForUserStmt = db.prepare(
  'UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ? AND revoked = 0',
);

export const refreshTokensRepo = {
  create(userId: number, tokenHash: string, expiresAt: Date): void {
    insertStmt.run(userId, tokenHash, expiresAt.toISOString());
  },
  findByHash(tokenHash: string): RefreshTokenRow | undefined {
    return byHashStmt.get(tokenHash) as RefreshTokenRow | undefined;
  },
  revoke(id: number): void {
    revokeStmt.run(id);
  },
  /** Revokes every active refresh token for a user (used on reuse detection / logout-all). */
  revokeAllForUser(userId: number): void {
    revokeAllForUserStmt.run(userId);
  },
};
