# 02 — Authentication Service Specification

**Phase 2 deliverable.** Written before the auth code. Defines endpoints, token lifetimes, storage strategy, and error cases for the Node/Express + TypeScript + SQLite auth service.

## 1. Goals

- Register users with **securely hashed** passwords.
- Issue a short-lived **JWT access token** on login.
- Issue a **refresh token** with the **full refresh flow**: rotation, expiry, and revocation on logout.
- Protect at least one route with auth middleware.
- Return structured, meaningful errors without leaking internals or enabling user enumeration.

## 2. Password hashing — decision & rationale

- **Algorithm: bcrypt** (via `bcryptjs`), **cost factor 12**.
- **Why bcrypt:** purpose-built adaptive password hash — salted per-user automatically, deliberately slow, tunable work factor. Not a general-purpose fast hash (SHA-256/MD5 are wrong for passwords — too fast, brute-forceable).
- **Why `bcryptjs` (pure JS) over native `bcrypt`:** zero native-build friction so the reviewer can `npm install` and run in minutes on any OS; same algorithm and format. Cost 12 balances security vs. login latency (~150–250ms/hash).
- Password policy: **minimum 8 characters** (enforced server-side; also client-side in the UI).
- The password hash is **never** returned in any API response or included in a JWT.

## 3. Tokens

### 3.1 Access token (JWT)
- **Format:** JWT, signed **HS256** with `ACCESS_TOKEN_SECRET`.
- **Lifetime:** **15 minutes**.
- **Claims:** `sub` (user id), `email`, `iat`, `exp`. No sensitive data.
- **Transport:** returned in the JSON response body; the client keeps it **in memory** (see Phase 3 integration spec for the browser-side justification).
- **Verification:** `requireAuth` middleware validates signature + expiry and attaches `req.user`.

### 3.2 Refresh token
- **Format:** opaque, high-entropy random string — `crypto.randomBytes(48)` hex (not a JWT). Opaque tokens are trivially revocable server-side.
- **Lifetime:** **7 days**.
- **Server storage:** only a **SHA-256 hash** of the token is stored in the `refresh_tokens` table — never the raw value. A DB leak therefore does not expose usable tokens.
- **Client storage:** sent as an **httpOnly, SameSite=Strict** cookie (`Secure` in production) scoped to the auth path. httpOnly keeps it out of reach of JavaScript/XSS; the client never reads it.

### 3.3 Refresh flow — rotation, expiry, revocation, reuse detection
- **Rotation:** every successful `/refresh` **revokes the presented token** and issues a **new** refresh token (new cookie) + new access token. Tokens are single-use.
- **Expiry:** a token past `expires_at` is rejected (401) and treated as invalid.
- **Revocation on logout:** `/logout` revokes the current refresh token and clears the cookie.
- **Reuse detection:** if a **already-revoked** token is presented (i.e. someone replayed a rotated/stolen token), we treat it as compromise and **revoke the user's entire token family** (all their refresh tokens), forcing re-login everywhere. This is the recommended hardening for rotating refresh tokens.

## 4. Data model (SQLite)

```sql
users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,      -- stored lowercase
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

refresh_tokens (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,        -- sha256(raw token)
  expires_at  TEXT NOT NULL,
  revoked     INTEGER NOT NULL DEFAULT 0,  -- 0/1
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
```

## 5. Endpoints

Base path: `/api/auth`. All bodies are JSON. Success/response shapes below.

| Method | Path | Auth | Body | Success | Notes |
|--------|------|------|------|---------|-------|
| POST | `/register` | public | `{ email, password }` | `201 { user, accessToken }` + refresh cookie | Creates user, auto-logs in. |
| POST | `/login` | public | `{ email, password }` | `200 { user, accessToken }` + refresh cookie | |
| POST | `/refresh` | refresh cookie | — | `200 { accessToken }` + new refresh cookie | Rotates refresh token. |
| POST | `/logout` | refresh cookie | — | `204` + clears cookie | Revokes refresh token. |
| GET | `/me` | **access token** | — | `200 { user }` | **Protected route** (middleware). |

`user` shape: `{ id, email }`. Never includes the password hash.

## 6. Validation rules

- `email`: required, valid email format, normalized to lowercase/trimmed. Unique.
- `password`: required, string, length ≥ 8 (register). Login only checks presence.
- Validation performed server-side with **zod**; failures → `400` with field details.

## 7. Error responses

Uniform shape:

```json
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Invalid email or password." } }
```

| HTTP | code | When |
|------|------|------|
| 400 | `VALIDATION_ERROR` | Body fails schema (includes `details`). |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password (login). **Same message** for unknown email vs. wrong password — no user enumeration. |
| 401 | `UNAUTHENTICATED` | Missing/invalid/expired access token on a protected route. |
| 401 | `INVALID_REFRESH_TOKEN` | Missing/invalid/expired/revoked refresh token. |
| 409 | `EMAIL_TAKEN` | Email already registered. |
| 404 | `NOT_FOUND` | Unknown route. |
| 500 | `INTERNAL` | Unexpected error. Stack traces never sent to the client. |

## 8. Security considerations (checklist the code must satisfy)

- [x] Passwords hashed with bcrypt (cost 12); never stored/returned in plaintext.
- [x] Refresh tokens stored only as SHA-256 hashes.
- [x] Access tokens short-lived (15m); refresh tokens rotated and revocable.
- [x] Login errors do not reveal whether an email exists.
- [x] JWT secret and config from env (`.env`, git-ignored); `.env.example` committed.
- [x] httpOnly + SameSite cookie for the refresh token (not readable by JS).
- [x] Refresh-token reuse detection revokes the whole family.
- [x] No stack traces or internal details in client-facing errors.

## 9. Environment variables

| Var | Example | Purpose |
|-----|---------|---------|
| `PORT` | `4000` | API port |
| `NODE_ENV` | `development` | Toggles `Secure` cookie, error verbosity |
| `ACCESS_TOKEN_SECRET` | (random 32+ bytes) | Signs access JWTs |
| `ACCESS_TOKEN_TTL` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | Refresh token lifetime (days) |
| `DATABASE_FILE` | `./data/app.sqlite` | SQLite file path |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed SPA origin (credentials) |
