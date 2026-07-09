# 03 — Frontend ↔ Backend Integration Specification (Auth)

**Phase 3 deliverable.** Written before wiring the UI to the auth API. Covers token storage in the browser, automatic access-token refresh, and route guarding.

## 1. Objective

Wire **register / login / logout** in the React SPA to the Phase 2 auth API, with:
- a justified **browser token-storage strategy**,
- **automatic access-token refresh** on `401`,
- **route guarding** for authenticated pages.

## 2. Token storage strategy (the key decision)

| Token | Where it lives | Why |
|-------|----------------|-----|
| **Access token** | **In memory** (a module variable in the API client, mirrored in React state) | Not readable by other scripts across reloads; **not** in `localStorage`/`sessionStorage`, so an XSS payload can't exfiltrate a long-lived credential. Short 15-min lifetime caps the blast radius if leaked. |
| **Refresh token** | **httpOnly, SameSite=strict cookie** (set by the backend) | `httpOnly` ⇒ JavaScript cannot read it (XSS-safe); `SameSite=strict` ⇒ not sent cross-site (CSRF-safe). The SPA never sees or handles the raw refresh token. |

**Consequence — refresh on load:** because the access token is in memory only, a full page reload loses it. On app startup the client calls `POST /api/auth/refresh` (the browser automatically sends the httpOnly cookie). If it succeeds we restore the session (new access token + `/me` user); if it fails (no/expired cookie) the user is treated as logged out. This is the standard "silent refresh" pattern and avoids persisting any credential in JS-readable storage.

**Rejected alternative:** storing the access (or refresh) token in `localStorage`. It's convenient and survives reloads, but any XSS can read it and exfiltrate a bearer token. We accept the small cost of a refresh-on-load in exchange for keeping no token in JS-readable storage.

## 3. API client

A single axios instance (`src/api/client.ts`), `baseURL: '/api'`, `withCredentials: true` (so the refresh cookie is sent).

- **Request interceptor:** if an in-memory access token exists, attach `Authorization: Bearer <token>`.
- **Response interceptor (auto-refresh):** on a `401` that is **not** itself the refresh/login/register call and hasn't already been retried:
  1. call `POST /api/auth/refresh` **once** (concurrent 401s share a single in-flight refresh promise — no stampede),
  2. on success, store the new access token and **retry the original request** with it,
  3. on failure, clear the in-memory token, broadcast a "session expired" event, and let the `401` propagate (guards redirect to `/login`).

The access token is held in `client.ts` via `setAccessToken()` / `getAccessToken()` so both interceptors and `AuthContext` read the same source of truth.

## 4. Auth API module (`src/api/auth.ts`)

| Function | Calls | Returns / effect |
|----------|-------|------------------|
| `register(email, password)` | `POST /auth/register` | `{ user, accessToken }`; store access token |
| `login(email, password)` | `POST /auth/login` | `{ user, accessToken }`; store access token |
| `refresh()` | `POST /auth/refresh` | `{ accessToken }`; store access token |
| `me()` | `GET /auth/me` | `{ user }` |
| `logout()` | `POST /auth/logout` | clears in-memory token |

## 5. AuthContext (real implementation)

Replaces the Phase 1 stub:
- **State:** `user`, `initializing`.
- **On mount:** attempt `refresh()`; on success call `me()` and set `user`; always end with `initializing = false`.
- **`login` / `register`:** call the API, set `user` from the response.
- **`logout`:** call `logout()` API, clear token + `user`, redirect to `/login`.
- **Session-expired listener:** when the client broadcasts `auth:session-expired` (refresh failed mid-session), clear `user` so guards redirect.

## 6. Route guarding

- `ProtectedRoute` (exists) renders a loading state while `initializing`, then redirects to `/login` if there is no `user`, preserving the attempted location for post-login return.
- `PublicOnly` (exists) redirects authenticated users away from `/login` and `/register`.

## 7. Error surfacing

- Auth API errors map the backend `{ error: { code, message } }` to a thrown `Error(message)`; forms display `message` (e.g. "Invalid email or password.").
- Network/unknown errors show a generic "Something went wrong. Please try again."

## 8. Error / edge cases to handle

- Refresh on load with no cookie → silently unauthenticated (no console errors).
- Access token expires mid-session → interceptor refreshes and retries transparently.
- Refresh token expired/revoked → one failed refresh → redirect to `/login`.
- Multiple concurrent requests 401 at once → single shared refresh, all retried.
- Logout → cookie cleared server-side, in-memory token dropped, cannot access protected routes.
