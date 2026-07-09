import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

// Vitest sets NODE_ENV=test by default, so env.ts uses an in-memory SQLite DB
// and a default signing secret — the app is exercised for real (no mocks).
const app = createApp();

let counter = 0;
const uniqueEmail = () => `user${Date.now()}_${counter++}@example.com`;
const PASSWORD = 'password123';

/** Pulls the raw `refreshToken=<value>` pair from a Set-Cookie header for replay. */
function refreshCookie(res: request.Response): string {
  const cookies = (res.headers['set-cookie'] as unknown as string[]) ?? [];
  const cookie = cookies.find((c) => c.startsWith('refreshToken='));
  if (!cookie) throw new Error('no refresh cookie set');
  return cookie.split(';')[0];
}

async function registerUser(email = uniqueEmail()) {
  const res = await request(app).post('/api/auth/register').send({ email, password: PASSWORD });
  return { email, res };
}

describe('registration', () => {
  it('creates a user and returns an access token + refresh cookie', async () => {
    const { email, res } = await registerUser();
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe(email);
    expect(typeof res.body.accessToken).toBe('string');
    expect(refreshCookie(res)).toContain('refreshToken=');
    // Never leak the hash / password.
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it('rejects a duplicate email with 409', async () => {
    const { email } = await registerUser();
    const res = await request(app).post('/api/auth/register').send({ email, password: PASSWORD });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects a short password with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: uniqueEmail(), password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an invalid email with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'not-an-email', password: PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('login', () => {
  it('logs in with correct credentials', async () => {
    const { email } = await registerUser();
    const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
  });

  it('rejects a wrong password with 401 INVALID_CREDENTIALS', async () => {
    const { email } = await registerUser();
    const res = await request(app).post('/api/auth/login').send({ email, password: 'wrongpassword' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('gives the SAME error for an unknown email (no user enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: uniqueEmail(), password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');
  });
});

describe('protected route GET /api/auth/me', () => {
  it('rejects a request with no token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a garbage token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns the current user with a valid token', async () => {
    const { email, res: reg } = await registerUser();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${reg.body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(email);
  });
});

describe('refresh, rotation, revocation, reuse detection', () => {
  it('refreshes with a valid cookie and returns a new access token', async () => {
    const { res: reg } = await registerUser();
    const res = await request(app).post('/api/auth/refresh').set('Cookie', refreshCookie(reg));
    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
  });

  it('revokes the refresh token on logout', async () => {
    const { res: reg } = await registerUser();
    const cookie = refreshCookie(reg);
    const logout = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(logout.status).toBe(204);
    const after = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(after.status).toBe(401);
    expect(after.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('rotates tokens and detects reuse (revokes the whole family)', async () => {
    const { res: reg } = await registerUser();
    const tokenA = refreshCookie(reg);

    // First refresh: A -> B (A now revoked).
    const first = await request(app).post('/api/auth/refresh').set('Cookie', tokenA);
    expect(first.status).toBe(200);
    const tokenB = refreshCookie(first);

    // Replay the old token A -> rejected, and triggers family revocation.
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', tokenA);
    expect(replay.status).toBe(401);

    // B was minted legitimately, but reuse detection revoked the whole family.
    const useB = await request(app).post('/api/auth/refresh').set('Cookie', tokenB);
    expect(useB.status).toBe(401);
    expect(useB.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });
});
