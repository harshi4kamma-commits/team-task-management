# AI_WORKFLOW_LOG.md

Per-phase engineering log. For each phase: the **objective**, **assumptions/constraints**, and **what went right / needed refinement / how we adjusted**. Written before or immediately after each phase's code.

---

## Phase 0 — Repo scaffolding & process docs

**Objective:** Establish a clean single-repo structure connected to GitHub and stand up the process-documentation scaffolding (`README.md`, `CLAUDE.md`, `AI-PROCESS.md`, this log, `specs/`, `design/`, `backend/`, `frontend/`, `.gitignore`) before any application code.

**Assumptions / constraints handled:**
- The GitHub repo started essentially empty (a single empty `readme.md`) and there was an accidental nested git repo locally. Consolidated to one repo at `C:\Team_TaskManagement_App` whose `main` tracks `origin/main`.
- Fixed stack per project rules: TypeScript + Node/Express, React + TypeScript, SQLite. Locked into `CLAUDE.md`.
- The assessment brief also requires an `AI-PROCESS.md` (its "core deliverable"). We maintain **both** `AI_WORKFLOW_LOG.md` (per-phase engineering log, per the user's rule) and `AI-PROCESS.md` (assessment format: tools/prompts/interventions/time log). They are complementary, not duplicated.

**What went right:** Clean directory layout and living docs are in place; committing them first gives a meaningful "process starts here" commit.

**What needed refinement:** `pandoc` was not installed, so the `.docx` brief couldn't be converted the usual way. **Adjusted** by unzipping the docx and extracting text from `word/document.xml` directly.

---

## Phase 1 — UI/UX design & frontend scaffold

**Objective:** Produce the UI spec (`specs/01-ui-spec.md`), AI-generated mockups (`design/*.html`) for login/register, dashboard, and task create/edit, then scaffold a React + TypeScript (Vite) frontend that faithfully implements the spec's screens, components, routing, and design tokens.

**Assumptions / constraints handled:**
- **Mockup tooling:** Rather than an external design tool (v0/Figma AI), mockups were authored as self-contained HTML mirroring the spec's design tokens — keeps artifacts in-repo, diffable, and a 1:1 reference for the React build. Rationale recorded in the spec and `AI-PROCESS.md`.
- **Phase boundaries:** Auth actions and task data are **stubbed** in Phase 1 (in-memory/localStorage user, sample tasks). Real API wiring is deferred to Phase 3 (auth) and Phase 4 (CRUD). Every stub is commented with the phase that replaces it, so the scaffold compiles and renders without a backend yet.
- **Routing choice:** task create/edit are real routes (`/tasks/new`, `/tasks/:id/edit`) not just modals, for shareable/back-button-friendly URLs (justified in the spec).

**What went right:** `npm run build` (tsc project references + vite) passes with `strict`, `noUnusedLocals`, and `noUnusedParameters` on — the scaffold is type-clean, not just runnable.

**What needed refinement:** First build failed with `TS6310: Referenced project 'tsconfig.node.json' may not disable emit`. Cause: I set `"noEmit": true` in the composite `tsconfig.node.json`, but TS composite/referenced projects must be able to emit build-info. **Adjusted** by removing `noEmit` from that referenced config (the app `tsconfig.json` keeps `noEmit` since Vite handles bundling). Logged as an intervention in `AI-PROCESS.md`.

---

## Phase 2 — Backend authentication service

**Objective:** Build the auth service per `specs/02-auth-spec.md`: register (bcrypt-hashed passwords), login issuing a short-lived JWT access token, a rotating refresh-token flow (rotation + expiry + revocation on logout + reuse detection), and at least one middleware-protected route (`GET /api/auth/me`). SQLite via `better-sqlite3`.

**Assumptions / constraints handled:**
- **`bcryptjs` over native `bcrypt`** and **`better-sqlite3` (has Node 22 prebuilds)** to keep `npm install` friction-free for the reviewer. Documented in the spec.
- **Auto-login on register:** `/register` issues tokens (not just creates the user) for smoother UX; recorded in the spec's endpoint table.
- **Refresh token transport:** raw token only ever leaves the server as an **httpOnly, SameSite=strict** cookie scoped to `/api/auth`; the DB stores only its SHA-256 hash.
- **Test isolation:** `NODE_ENV=test` uses an in-memory SQLite DB and a default secret so the Phase 5 suite runs with no `.env`.
- Added the `tasks` table to the boot schema now (forward-compatible) to avoid a migration churn in Phase 4.

**What went right:** Type-check clean under `strict` + `noUnusedLocals`. A scripted end-to-end smoke test (register → 401 without token → 200 `/me` with token → refresh → logout → refresh-after-logout 401, plus wrong-password 401 / duplicate 409 / short-password 400) passed on the first full run.

**What needed refinement:** The smoke test surfaced that a refreshed access token was **byte-identical** to the previous one when issued within the same second (JWT `iat`/`exp` have 1-second resolution and the payload was identical). Not a rotation bug (the refresh *token* rotated correctly), but confusing and undesirable for token identity. **Adjusted** by adding a random `jti` claim so every access token is unique; re-verified `different = True`. Logged as an intervention.

**Security review catches (deliberate, logged in `AI-PROCESS.md`):** refresh tokens hashed at rest (never stored raw); login runs a dummy bcrypt compare for unknown emails so response timing doesn't reveal whether an account exists (anti-enumeration); identical error message for unknown-email vs. wrong-password.

---

## Phase 3 — Wire UI to the auth backend

**Objective:** Implement `specs/03-integration-spec.md`: wire register/login/logout to the API, choose and justify a browser token-storage strategy, add automatic access-token refresh on 401, and guard authenticated routes. Replace the Phase 1 auth stub with real calls.

**Assumptions / constraints handled:**
- **Token storage:** access token **in memory** (module variable in `api/client.ts` + React state); refresh token in the backend-set **httpOnly, SameSite=strict** cookie. Nothing sensitive in `localStorage` (XSS-safe). Consequence handled: a **silent refresh on load** restores the session across reloads (documented + rejected the `localStorage` alternative in the spec).
- **Auto-refresh:** axios response interceptor refreshes once on 401 (skipping auth-flow URLs and already-retried requests) and retries the original request; concurrent 401s share one in-flight refresh.
- Verified the whole flow in a real browser (Preview): unauthenticated → redirect to `/login`; register → dashboard; reload → session restored.

**What went right:** Register/login/guard/redirect all worked first try in the browser; strict build stays clean.

**What needed refinement (real bug — see Intervention #4 / Phase 5 debug write-up):** The browser network trace showed **two** `POST /auth/refresh` on load. Root cause: React **StrictMode double-invokes** the mount effect, so `restoreSession` fired two concurrent refreshes with the same cookie; because refresh **rotates with reuse-detection**, the second (now-stale) token looked like a replayed/stolen token and could revoke the **entire token family**, intermittently logging the user out on reload. **Adjusted** by exporting the interceptor's single-flight `refreshAccessToken()` and routing the bootstrap refresh through it too, collapsing concurrent refreshes into one network call. Re-verified in the browser: exactly one `/auth/refresh` on reload, session restored. (Cross-tab concurrent refresh remains a known limitation — noted for future work.)

---

## Phase 4 — Task CRUD (API + UI)

**Objective:** Implement `specs/04-crud-spec.md`: create / list-with-filter / update / delete, all scoped to the authenticated user, with server-side validation and meaningful errors — then wire the dashboard and task form to it.

**Assumptions / constraints handled:**
- **Ownership = 404, not 403:** another user's task id returns `404 NOT_FOUND` rather than `403`, so the API never confirms that someone else's task exists. Every SQL statement is parameterized by `user_id` (no cross-user query path exists).
- **Server-side filtering:** the dashboard's status/priority selects hit `GET /api/tasks?status=&priority=`; the list is filtered in SQL (bound params, never interpolated) — the Phase 1 client-side sample filtering was replaced.
- **Refetch over optimistic update:** after create/update/delete the UI refetches (or removes locally for delete) — simplest correct behaviour at this scale.
- Reused the Phase 3 axios client so task calls automatically get the auth header + silent refresh.

**What went right:** Backend and frontend both type-check clean. A scripted two-user API test passed on the first run: create, list, `status=todo` filter, **isolation** (Bob sees 0 of Alice's tasks and gets 404 on GET/PUT/DELETE of her task id), validation 400, unauth 401, delete 204. Then verified the UI path in the browser — created a task via the form and saw it persist and render on the dashboard.

**What needed refinement:** Nothing substantive — the spec-first approach meant the enum/validation/ownership rules were settled before coding. Minor: normalized empty form values (blank due date → `null`, blank description → omitted) so the payload matches the zod schema exactly.

---

## Phase 5 — Verification (tests + debugging session)

**Objective:** Implement `specs/05-verification-spec.md`: automated tests for the auth flow, and a written record of a real AI-assisted debugging session.

**Assumptions / constraints handled:**
- **Vitest + supertest** drive the real Express app in-process against an **in-memory** SQLite DB (`NODE_ENV=test` — set automatically by Vitest). No mocks: real hashing, JWT, cookies, and rotation logic run.
- Tests assert **status codes AND error codes/shape**, and cover the *security properties*, not just happy paths — notably that unknown-email and wrong-password are indistinguishable (anti-enumeration) and that reuse detection revokes the whole token family.
- Reviewed the AI-generated tests per the brief's instruction; the review checklist is written into the spec (§4).

**What went right:** 13/13 tests pass. The debugging session for the write-up was a genuine one from Phase 3 (the StrictMode double-refresh vs. reuse-detection race), documented end-to-end: symptom → how it was described to the AI → network-trace investigation → root cause → fix → validation.

**What needed refinement:** `.ts` source uses `.js` import specifiers (NodeNext style); confirmed Vitest/Vite resolve these to the `.ts` files, so no separate test tsconfig was needed. Tests use unique emails per case to stay independent within the shared in-memory DB.

---

## Summary

All five assessment phases completed spec-first, each committed separately (readable history). Verified at three levels: **unit/integration tests** (auth), **scripted API tests** (auth smoke + two-user CRUD isolation), and **real-browser** walkthrough (register/login/guarding/CRUD/reload). One genuine security-relevant bug found and fixed via reading the browser network trace.

---

## Addendum — API-testing MCP server

Post-assessment dev-tooling request, not one of the five graded phases, so no `specs/06-*.md` was written for it — logged here instead per the project's usual discipline.

**Objective:** Build `mcp-server/api-mcp-server.ts`, an MCP server exposing `http_get`/`http_post`/`http_put`/`http_delete` tools that call directly into the running Express backend, for exercising endpoints from an MCP client instead of curl/Postman.

**Assumptions / constraints handled:**
- Requested base URL was `http://localhost:5000`; this repo's backend actually defaults to `PORT=4000` (`.env.example`, `env.ts`, the frontend's Vite proxy all agree on 4000). Rather than silently pick one, the tool defaults to the requested `5000` but is overridable via `API_BASE_URL`, logs a stderr warning about the mismatch on boot, and the project's own `.mcp.json` points it at the real `4000` so it works out of the box in this repo.
- **In-memory cookie jar:** the backend's refresh flow depends on an httpOnly cookie; a bare `fetch()` drops `Set-Cookie` by default, which would silently break `register → refresh → logout` chaining through the tool. Added automatic cookie capture/replay plus a `reset_session` tool to clear it, so the tool actually exercises this app's specific auth design rather than a generic HTTP client.
- All diagnostics go to `stderr` — stdout is reserved for the MCP JSON-RPC transport (newline-delimited JSON, confirmed by reading the installed SDK's `stdio.js`); a stray `console.log` would corrupt the protocol stream.

**What went right:** Verified with a real MCP client simulation (JSON-RPC `initialize` → `tools/list` → `tools/call`) against the actual running backend, not just a type-check: register (201) → authenticated `/me` (200) → unauthenticated `/me` (401) → cookie-driven `/refresh` with rotation confirmed (new token ≠ old) → task create/update/delete (201/200/204) → `reset_session` → post-reset refresh correctly rejected (401), proving the cookie jar was genuinely driving the auth rather than coincidentally passing.

**What needed refinement:** Had to read the installed SDK's `.d.ts` (`server/mcp.d.ts`) to get the exact `tool(name, description, zodShape, callback)` overload right for the installed version (`@modelcontextprotocol/sdk@1.29.0`) rather than guessing from memory — the SDK's tool-registration API has changed across versions.

