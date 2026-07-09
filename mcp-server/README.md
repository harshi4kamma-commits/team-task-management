# api-mcp-server

An MCP server that exposes `http_get` / `http_post` / `http_put` / `http_delete` tools calling straight into the Team Task Manager Express backend — for testing endpoints directly from an MCP client (Claude Code, Claude Desktop, etc.) instead of curl/Postman.

## Tools

| Tool | Args | Notes |
|------|------|-------|
| `http_get` | `path`, `query?`, `headers?` | |
| `http_post` | `path`, `body?`, `headers?` | body sent as `application/json` |
| `http_put` | `path`, `body?`, `headers?` | body sent as `application/json` |
| `http_delete` | `path`, `query?`, `headers?` | |
| `reset_session` | — | clears the cookie jar (see below) |

`path` is relative to the backend, e.g. `/api/auth/login` or `/api/tasks/3`.

**Cookie jar:** the backend's refresh-token flow depends on an httpOnly cookie set by `/api/auth/register` and `/api/auth/login`. This server keeps an in-memory cookie jar so that cookie is captured and replayed automatically on subsequent calls — `http_post /api/auth/refresh` and `/api/auth/logout` just work without you having to copy the `Set-Cookie` value by hand. Call `reset_session` to drop it and test as a logged-out client.

**Auth header:** for protected routes, pass the access token yourself: `headers: { "Authorization": "Bearer <accessToken>" }` (grab `accessToken` from the register/login/refresh response body).

## Base URL

Defaults to `http://localhost:5000`, overridable via the `API_BASE_URL` env var.

> **This repo's backend actually runs on port 4000 by default** (see [`backend/.env.example`](../backend/.env.example)) — the `5000` default here matches what was asked for, but it won't match this backend out of the box. Either start the backend with `PORT=5000`, or set `API_BASE_URL=http://localhost:4000` when running this server. The project's `.mcp.json` (see below) already points at `4000` to match the real backend.

## Run standalone

```bash
cd mcp-server
npm install
API_BASE_URL=http://localhost:4000 npm start
```

## Use from Claude Code

This repo's root [`.mcp.json`](../.mcp.json) registers it as a project-scoped MCP server (pointed at `http://localhost:4000` to match the real backend), so it's picked up automatically when Claude Code opens this project — as long as the backend (`cd backend && npm run dev`) is running.

## Example session

```
tools/call http_post  { path: "/api/auth/register", body: { email: "a@b.com", password: "password123" } }
  -> 201, { user, accessToken }, refresh cookie captured automatically

tools/call http_get   { path: "/api/tasks", headers: { Authorization: "Bearer <accessToken>" } }
  -> 200, { tasks: [] }

tools/call http_post  { path: "/api/tasks", headers: { Authorization: "Bearer <accessToken>" },
                        body: { title: "Try the MCP server", priority: "high" } }
  -> 201, { task: { id: 1, title: "Try the MCP server", status: "todo", ... } }

tools/call http_post  { path: "/api/auth/refresh" }   // no args needed -- cookie jar handles it
  -> 200, { accessToken: "<new token>" }

tools/call reset_session {}
  -> "Session cookies cleared."
```
