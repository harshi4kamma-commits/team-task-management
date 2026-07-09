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
