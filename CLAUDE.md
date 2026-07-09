# CLAUDE.md — Project rules for the AI development partner

These are the standing instructions the AI agent (Claude Code) follows for this repository. They were authored at project start and are part of the assessment deliverables.

## Core rules

1. **Tech stack (fixed):**
   - Backend: **TypeScript** on **Node.js + Express**
   - Frontend: **React + TypeScript** (Vite)
   - Database: **SQLite**
   Do not introduce other frameworks/DBs without an explicit decision recorded in `AI_WORKFLOW_LOG.md`.

2. **Spec-driven development:** Before writing code for a phase, write and commit the phase's markdown spec under `specs/` (e.g. `specs/02-auth-spec.md`). Code follows the spec; if reality forces a deviation, update the spec.

3. **AI workflow log:** Maintain `AI_WORKFLOW_LOG.md`. Before or immediately after writing a phase's code, record:
   - the core objective of the step,
   - assumptions made / constraints handled,
   - what went right, what needed refinement, and how it was adjusted.

4. **AI process documentation:** Maintain `AI-PROCESS.md` as the project progresses (not reconstructed at the end): tools used, key prompts verbatim, interventions where AI output was corrected/rejected, and a rough per-phase time log.

5. **Commit history is a deliverable:** Commit per phase minimum, with meaningful messages. Never squash the history to a single commit.

## Engineering conventions

- **Security first for auth:** never store plaintext passwords; hash with bcrypt. Keep secrets in `.env` (git-ignored) with a committed `.env.example`. Access tokens short-lived; refresh tokens rotated and revocable.
- **Validation:** validate all request bodies server-side; return meaningful, structured error responses (`{ error: { code, message } }`), never leak stack traces to clients.
- **Scoping:** every task query is scoped to the authenticated user — a user can never read or mutate another user's tasks.
- **Types:** no `any` in committed code unless justified with a comment. Share request/response types where practical.
- **Small, reviewable changes:** prefer clarity over cleverness; the human reviewer must be able to audit AI-generated code quickly.

## When correcting AI output

If AI-generated code is wrong or insecure, record it under **Interventions** in `AI-PROCESS.md`: what was wrong, how it was detected, and the fix.
