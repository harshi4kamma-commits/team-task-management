# Team Task Manager

A small, well-built team task management app built as an AI-assisted development assessment. Users register, log in, and manage tasks (title, description, status, priority, due date). The domain is intentionally simple — the focus is the **process**: how the app was planned, prompted, verified, and corrected while building with an AI development partner.

> **Read [`AI-PROCESS.md`](AI-PROCESS.md)** for the AI workflow narrative (tools, prompts, interventions, time log) and [`AI_WORKFLOW_LOG.md`](AI_WORKFLOW_LOG.md) for the per-phase engineering log.

## Stack choices & rationale

| Layer | Choice | One-line rationale |
|-------|--------|--------------------|
| Frontend | **React + TypeScript (Vite)** | Type-safe components, fast dev server, minimal config vs. CRA. |
| Backend | **Node.js + Express + TypeScript** | Same language across the stack; Express is minimal and explicit, easy to audit AI-generated middleware. |
| Database | **SQLite (`better-sqlite3`)** | Zero-config, file-based, synchronous API — perfect for a take-home; no external service to run. |
| Auth | **JWT access + rotating refresh tokens** | Stateless access tokens + server-tracked refresh tokens allow real logout/revocation. |
| Password hashing | **bcrypt** | Battle-tested, adaptive cost factor; see [`specs/02-auth-spec.md`](specs/02-auth-spec.md) for the why. |

## Repository layout

```
.
├── AI-PROCESS.md          # Core deliverable: AI tools, prompts, interventions, time log
├── AI_WORKFLOW_LOG.md     # Per-phase engineering log (objective / assumptions / refinements)
├── CLAUDE.md              # Project rules given to the AI agent
├── specs/                 # Markdown specs written BEFORE each phase's code
│   ├── 01-ui-spec.md
│   ├── 02-auth-spec.md
│   ├── 03-integration-spec.md
│   ├── 04-crud-spec.md
│   └── 05-verification-spec.md
├── design/                # AI-generated UI mockups (HTML)
├── backend/               # Express + TypeScript + SQLite API
├── frontend/              # React + TypeScript (Vite) SPA
└── mcp-server/            # MCP server for testing the API directly (see below)
```

## Prerequisites

- **Node.js ≥ 18** (developed on v22) and npm ≥ 9

## Run it locally (< 10 minutes)

Open **two terminals**.

### 1. Backend

```bash
cd backend
cp .env.example .env      # PowerShell: Copy-Item .env.example .env
npm install
```

Generate a real signing secret and put it in `.env` (`ACCESS_TOKEN_SECRET`) — the shipped placeholder is not safe to run with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

```bash
npm run dev               # starts API on http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev               # starts SPA on http://localhost:5173
```

Open <http://localhost:5173>, register a user, and start managing tasks. The frontend proxies API calls to the backend.

## Time spent

**~8 hours** total, tracked per phase as the work happened (full rationale in [`AI-PROCESS.md`](AI-PROCESS.md#time-log-rough)):

| Phase | ~Time |
|-------|------:|
| 0 — Repo scaffolding, process docs, rules | 0.5 h |
| 1 — UI spec, mockups, frontend scaffold | 1.5 h |
| 2 — Auth service (spec + code) | 2 h |
| 3 — Wire UI to auth | 1.5 h |
| 4 — Task CRUD | 1.5 h |
| 5 — Verification (tests + debug session) | 1 h |
| **Total** | **~8 h** |

## Testing the API directly (MCP server)

[`mcp-server/`](mcp-server/) exposes `http_get` / `http_post` / `http_put` / `http_delete` tools that call straight into the running backend, plus a `reset_session` tool — useful for exercising endpoints (including the cookie-based refresh flow) from an MCP client without curl/Postman. It's registered project-wide in [`.mcp.json`](.mcp.json) and picked up automatically by Claude Code as long as the backend is running. See [`mcp-server/README.md`](mcp-server/README.md) for details, including a base-URL note (defaults to `5000`; this repo's backend runs on `4000`).

## Tests

```bash
cd backend
npm test                  # auth-flow tests (Vitest + supertest)
```

## Design mockups

Static HTML mockups generated during Phase 1 live in [`design/`](design/). Open the `.html` files directly in a browser.

## Scope notes

See the bottom of [`AI-PROCESS.md`](AI-PROCESS.md) for what was prioritized and any cuts, per the assessment's scope-judgment rule.
