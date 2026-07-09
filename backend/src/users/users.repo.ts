import { db } from '../db/index.js';

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  created_at: string;
}

/** Public-safe user shape (never exposes the password hash). */
export interface PublicUser {
  id: number;
  email: string;
}

export function toPublicUser(row: Pick<UserRow, 'id' | 'email'>): PublicUser {
  return { id: row.id, email: row.email };
}

const insertStmt = db.prepare(
  'INSERT INTO users (email, password_hash) VALUES (?, ?)',
);
const byEmailStmt = db.prepare('SELECT * FROM users WHERE email = ?');
const byIdStmt = db.prepare('SELECT * FROM users WHERE id = ?');

export const usersRepo = {
  create(email: string, passwordHash: string): UserRow {
    const info = insertStmt.run(email, passwordHash);
    return byIdStmt.get(info.lastInsertRowid) as UserRow;
  },
  findByEmail(email: string): UserRow | undefined {
    return byEmailStmt.get(email) as UserRow | undefined;
  },
  findById(id: number): UserRow | undefined {
    return byIdStmt.get(id) as UserRow | undefined;
  },
};
