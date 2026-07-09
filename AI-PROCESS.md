# AI-PROCESS.md — AI-Assisted Development Process

This is the core deliverable. It documents *how* this project was built with AI as the development partner, updated as the work progressed (not reconstructed at the end).

---

## Tools

| Tool | Used for |
|------|----------|
| **Claude Code (Claude Opus 4.8)** | The primary development agent — planning, writing specs, generating backend/frontend code, tests, and this documentation; running the build/test commands and reading their output. |
| **Claude Code `docx` skill** | Reading the binary `.docx` assessment brief (converted the Word XML to readable text since `pandoc` was unavailable on the machine). |
| **git / GitHub** | Version control; commit-per-phase history is a graded deliverable. Repo: `harshi4kamma-commits/team-task-management`. |

> No paid mockup tools (v0/Figma AI/Uizard) were used — the UI mockups were generated as self-contained HTML by Claude from the UI spec. Rationale: keeps the design artifacts in-repo, diffable, and reproducible.

## Skills / commands / custom instructions

- **`CLAUDE.md`** (repo root) — the standing project rules the agent follows (fixed stack, spec-driven flow, logging discipline, security conventions). Written at project start.
- **Claude Code `docx` skill** — invoked to read the assessment brief.

## MCP servers

- None required for the build. The project uses no external services (SQLite is file-based). The GitHub remote is driven via the plain `git` CLI, not an MCP server.

## Plugins / extensions

- None beyond Claude Code itself.

---

## Prompts (verbatim, key ones)

### Project kickoff (planning prompt)
> "I want you to read the document and start creating the app. Here are our core project rules: 1. Tech Stack: TypeScript with Node/Express backend, React with TypeScript frontend, SQLite. 2. AI Workflow Log: maintain `AI_WORKFLOW_LOG.md` … 3. Spec-Driven Development: write and commit markdown specs under `specs/` BEFORE generating code for that phase. 4. Do complete all the phases with their respective md files."

This set the operating contract: spec-before-code, a maintained workflow log, and full-phase completion. It was captured into `CLAUDE.md` so the rules persist across turns.

### Phase 1 — UI + scaffold
> "Read the assessment doc and start creating the app … generate the frontend project scaffold from the spec." (paraphrased operating instruction — the standing rule is spec → mockups → scaffold.)

Approach directed to the agent: write `specs/01-ui-spec.md` first (screens, components, flows, tokens), generate HTML mockups matching those exact tokens, then build a strict-mode React+TS Vite scaffold that translates the mockups 1:1.

### Phase 2 — Auth service
Planning direction given to the agent (paraphrased standing instruction): "Write `specs/02-auth-spec.md` first — endpoints, token lifetimes, storage strategy, error cases. Then build register/login/refresh/logout with bcrypt password hashing, a short-lived JWT access token, and a rotating refresh token (rotation, expiry, revocation on logout). Protect `/me` with middleware. Treat auth security as the review hot-spot."

Verification prompt to self (how the code was checked): "Smoke-test the full flow with a script: register, call a protected route with and without the token, refresh, logout, then try to refresh again — assert the status codes match the spec's error table."

_(Further phase-specific prompts and correction prompts are appended below as each phase is executed.)_

---

## Interventions (where AI output was overridden / corrected / rejected)

Recorded chronologically. Auth security is an expected hot-spot.

**#1 — Phase 1 — Vite `tsconfig.node.json` emit error (build break).**
- *What was wrong:* The generated composite `tsconfig.node.json` had `"noEmit": true`; `tsc -b` failed with `TS6310: Referenced project may not disable emit`.
- *How it was caught:* Ran `npm run build` immediately after scaffolding instead of assuming it worked — the type-check failed.
- *Fix:* Removed `noEmit` from the referenced project (composite projects must emit build-info); the app-level `tsconfig.json` retains `noEmit` since Vite bundles. Rebuild passed.

**#2 — Phase 2 — Refresh returned a byte-identical access token (caught by testing).**
- *What was wrong:* On `/refresh`, the new access token string equaled the old one when both were issued in the same second — JWT `iat`/`exp` are second-resolution and the payload was identical.
- *How it was caught:* The end-to-end smoke script asserted `newAccessToken != oldAccessToken` and it failed.
- *Fix:* Added a random `jti` claim in `signAccessToken` so each issued token has a distinct identity. Re-ran the script — now distinct. (Also a foundation for per-token revocation if ever needed.)

**#3 — Phase 2 (security) — rejected two AI-typical insecure auth patterns.**
- *Pattern A — storing the refresh token verbatim:* the naive/common generation persists the raw refresh token in the DB, so a DB leak hands an attacker live sessions. *Rejected;* store only `sha256(token)` (`refreshTokens.repo` + `hashToken`). The raw value exists only in the httpOnly cookie.
- *Pattern B — early-return on unknown email:* `if (!user) return 401` *before* hashing lets an attacker distinguish "no such user" (fast) from "wrong password" (slow bcrypt) via response timing — user enumeration. *Rejected;* on unknown email we still run a bcrypt compare against a dummy hash and return the **same** `INVALID_CREDENTIALS` message. See `auth.service.ts login()`.
- *How I knew:* these are well-known auth footguns the spec's security checklist (§8) was written to force; each checklist item was verified against the implementation.

---

## Time log (rough)

| Phase | Description | Approx. time |
|-------|-------------|--------------|
| 0 | Repo scaffolding, process docs, rules | ~0.5 h |
| 1 | UI spec, mockups, frontend scaffold | ~1.5 h |
| 2 | Auth service (spec + code) | ~2 h |
| 3 | Wire UI to auth | _tbd_ |
| 4 | Task CRUD | _tbd_ |
| 5 | Verification (tests + debug session) | _tbd_ |

---

## Scope judgment — what was prioritized / cut

Filled in at the end. Guiding principle from the brief: *a smaller, well-built app with a clear AI-workflow trail beats a large app with no process.*
