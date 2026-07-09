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
