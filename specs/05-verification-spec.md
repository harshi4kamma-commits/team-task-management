# 05 — Verification Specification

**Phase 5 deliverable.** Test plan for the auth flow + a written record of a real AI-assisted debugging session.

## 1. Objective

- Automated tests for the **authentication flow** (the security-critical surface).
- A documented **debugging session** done with AI: a real bug, how it was described, and how the fix was validated.

## 2. Test stack

- **Vitest** + **supertest**, driving the Express app in-process (no port), against an **in-memory SQLite** DB (`NODE_ENV=test`). Run: `cd backend && npm test`.
- Tests import `createApp()` directly, so they exercise real routes, middleware, validation, hashing, and token logic — not mocks.

## 3. Auth-flow test cases

### Registration
- ✅ `201` with `{ user, accessToken }` and sets an httpOnly refresh cookie.
- ✅ duplicate email → `409 EMAIL_TAKEN`.
- ✅ password < 8 chars → `400 VALIDATION_ERROR`.
- ✅ invalid email → `400 VALIDATION_ERROR`.
- ✅ the response never contains a password hash.

### Login
- ✅ correct credentials → `200` + access token.
- ✅ wrong password → `401 INVALID_CREDENTIALS`.
- ✅ unknown email → `401 INVALID_CREDENTIALS` (**same code + message** as wrong password — no user enumeration).

### Protected route (`GET /me`)
- ✅ no token → `401 UNAUTHENTICATED`.
- ✅ malformed/garbage token → `401 UNAUTHENTICATED`.
- ✅ valid token → `200` with the current user.

### Refresh, rotation, revocation, reuse detection
- ✅ refresh with a valid cookie → `200` + a new access token.
- ✅ logout → `204`, then refresh with the same cookie → `401` (revoked).
- ✅ **rotation + reuse detection:** after refreshing once (token A → token B), replaying the old token A → `401`, **and** token B is then also rejected (the whole family is revoked on detected reuse).

## 4. What we deliberately review in AI-generated tests

Per the brief ("AI-generated tests are fine — but review them; we will"), the review checklist applied to these tests:
- Assertions check **status codes AND error codes/shape**, not just 2xx.
- The enumeration test asserts the two failure paths are **indistinguishable**, which is the actual security property (a test that only checks "wrong password → 401" would pass even if the code leaked enumeration).
- The reuse-detection test asserts the **second-order** effect (family revocation), not just that a replay fails.
- No test depends on another test's leftover state (unique emails per case).

## 5. AI debugging session (required)

**Title:** Session dropped on page reload — duplicate refresh racing the refresh-token reuse detection.

### The bug (symptom)
After wiring auth (Phase 3), logging in worked, but **reloading the page sometimes logged the user out**, and sometimes the *next* reload did. Intermittent — the hallmark of a race.

### How it was described to the AI
> "After login, reloading the SPA sometimes logs the user out. It's intermittent. The access token is in memory and I do a silent `/auth/refresh` on mount to restore the session. Refresh tokens rotate on the server with reuse detection. Look at the browser network trace on reload and figure out why the session dies."

### Investigation (with AI)
Instead of guessing, we read the **Preview browser network panel** on a plain reload and saw **two** `POST /api/auth/refresh` calls — one `200`, one `401` — for a single reload. That was the tell.

Reasoning chain:
1. React **StrictMode double-invokes** effects in dev, so the mount `restoreSession()` fired **twice**.
2. Both calls sent the **same** refresh cookie.
3. The server **rotates** on refresh: the first call revoked token A and issued B.
4. The second call presented A — now revoked — which the **reuse-detection** logic (correctly, from its viewpoint) treats as a **stolen/replayed token** and responds by **revoking the entire token family**, including the freshly minted B.
5. Net result: after the dust settled the cookie often held a revoked token → the next `/refresh` failed → logout.

So two *correct* features (StrictMode's double-invoke to surface bugs; aggressive reuse detection) combined into a real defect.

### The fix
Collapse concurrent refreshes into a **single in-flight request**. The 401-retry interceptor already had a `refreshPromise` singleton; we exported it as `refreshAccessToken()` and routed the bootstrap `restoreSession()` through the same singleton. Now any number of concurrent callers share one `/refresh` round-trip, so there is never a second, stale replay. (Commit: Phase 3 fix; code in `frontend/src/api/client.ts` + `auth.ts`.)

### How the fix was validated
- **In the browser:** repeated the exact reproduction — logged in, reloaded — and read the network panel: now exactly **one** `POST /auth/refresh → 200` followed by `GET /auth/me → 200`. Session persists across reloads.
- **Reasoned about production:** StrictMode double-invoke is dev-only, but genuine concurrency (multiple in-flight requests all 401-ing, or future multi-component mounts) can also trigger parallel refreshes — the single-flight fix covers those too.
- **Known limitation logged:** refresh coordination **across browser tabs** is still unsynchronized; documented as future work rather than silently ignored.

## 6. Manual verification performed (in addition to automated tests)

- Scripted end-to-end auth smoke test (PowerShell) matching the spec's error table.
- Two-user CRUD isolation test (Alice/Bob) — cross-user access returns `404`.
- Full UI walkthrough in a real browser: register → dashboard → create task → persists on reload; route guarding redirects unauthenticated users to `/login`.
