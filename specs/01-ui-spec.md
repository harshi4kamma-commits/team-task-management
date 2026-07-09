# 01 — UI/UX Specification

**Phase 1 deliverable.** Written before any frontend code. Defines the screens, components, user flows, and design decisions for the Team Task Manager SPA.

## 1. Goals & principles

- **Clarity over decoration.** A focused task tool, not a dashboard showcase.
- **Fast auth path.** Register/login must be 2 fields + submit; no friction.
- **Everything scoped to "my tasks".** The UI never implies cross-user visibility.
- **Accessible defaults:** semantic HTML, labelled inputs, visible focus states, colour is never the only status signal (also a text label).
- **Responsive:** usable from ~360px mobile up to desktop.

## 2. Design tokens

| Token | Value | Use |
|-------|-------|-----|
| Font | system-ui / Segoe UI stack | Body + headings |
| Primary | `#4f46e5` (indigo 600) | Buttons, active nav, links |
| Primary hover | `#4338ca` | Button hover |
| Background | `#f8fafc` (slate 50) | App background |
| Surface | `#ffffff` | Cards, inputs |
| Border | `#e2e8f0` (slate 200) | Card/input borders |
| Text | `#0f172a` (slate 900) | Primary text |
| Muted text | `#64748b` (slate 500) | Secondary text |
| Danger | `#dc2626` (red 600) | Delete, errors |
| Radius | `8px` | Cards, inputs, buttons |
| Spacing base | `4px` grid (4/8/12/16/24/32) | Layout rhythm |

### Status colours (task)
| Status | Colour | Label |
|--------|--------|-------|
| `todo` | slate `#64748b` | To Do |
| `in_progress` | amber `#d97706` | In Progress |
| `done` | green `#16a34a` | Done |

### Priority colours (task)
| Priority | Colour | Label |
|----------|--------|-------|
| `low` | slate | Low |
| `medium` | blue `#2563eb` | Medium |
| `high` | red `#dc2626` | High |

## 3. Screens

### 3.1 Login (`/login`)
- Centered card (max-width 400px) on app background.
- Fields: **Email** (email input), **Password** (password input).
- Primary button **"Log in"**; below it a link **"Need an account? Register"** → `/register`.
- Inline error area above the button for server errors (e.g. "Invalid email or password").
- On success → redirect to `/` (dashboard).

### 3.2 Register (`/register`)
- Same card layout. Fields: **Email**, **Password**, **Confirm password**.
- Client-side checks: valid email format, password ≥ 8 chars, passwords match — with inline field errors.
- Primary button **"Create account"**; link **"Have an account? Log in"** → `/login`.
- On success → auto-login and redirect to `/` (or redirect to `/login` if auto-login not wired — decided in Phase 3).

### 3.3 Dashboard (`/`) — protected
- **Top bar:** app name "Team Task Manager" (left), user email + **Log out** button (right).
- **Toolbar row:**
  - **"+ New Task"** primary button (opens task editor modal/route).
  - **Filters:** status dropdown (All / To Do / In Progress / Done) and priority dropdown (All / Low / Medium / High). At least the **status filter** is required by the brief.
  - Optional text search by title (nice-to-have).
- **Task list:** vertical list of **Task Card** components. Empty state: friendly message + "Create your first task".
- Each card shows: title, truncated description, status badge, priority badge, due date (formatted, red if overdue), and **Edit** / **Delete** actions.

### 3.4 Task create/edit (`/tasks/new`, `/tasks/:id/edit` — modal or route) — protected
- Form fields:
  - **Title** (text, required, ≤ 120 chars)
  - **Description** (textarea, optional, ≤ 2000 chars)
  - **Status** (select: To Do / In Progress / Done; default To Do)
  - **Priority** (select: Low / Medium / High; default Medium)
  - **Due date** (date picker, optional)
- Buttons: **Save** (primary), **Cancel** (secondary). Delete lives on the card, not the form.
- Validation errors shown inline per field; server validation errors surfaced in a summary.

## 4. Components

| Component | Responsibility |
|-----------|----------------|
| `AppLayout` | Top bar + `<Outlet/>` for protected pages |
| `ProtectedRoute` | Redirects to `/login` if unauthenticated (wired in Phase 3) |
| `AuthCard` | Shared card shell for login/register |
| `TextField` | Labelled input + error text |
| `Button` | Variant: primary / secondary / danger |
| `TaskList` | Renders list, empty state, loading state |
| `TaskCard` | Single task summary + actions |
| `TaskForm` | Create/edit form with validation |
| `FilterBar` | Status + priority filters |
| `Badge` | Status / priority pill |
| `Toast`/inline error | Surface API errors |

## 5. User flows

1. **Register → Dashboard:** visitor opens app → redirected to `/login` → clicks Register → submits valid form → lands on empty dashboard.
2. **Login → Dashboard:** returning user logs in → sees their tasks.
3. **Create task:** dashboard → "+ New Task" → fill form → Save → new card appears at top of list.
4. **Filter:** dashboard → choose status "In Progress" → list narrows to matching tasks.
5. **Edit task:** card → Edit → change status to Done → Save → badge updates.
6. **Delete task:** card → Delete → confirm → card removed.
7. **Logout:** top bar → Log out → tokens cleared, redirect to `/login`.
8. **Session expiry:** access token expires → app silently refreshes (Phase 3) → if refresh fails, redirect to `/login`.

## 6. Routing map

| Path | Screen | Guard |
|------|--------|-------|
| `/login` | Login | public (redirect to `/` if already authed) |
| `/register` | Register | public |
| `/` | Dashboard | protected |
| `/tasks/new` | Task form (create) | protected |
| `/tasks/:id/edit` | Task form (edit) | protected |
| `*` | Not found → redirect `/` | — |

## 7. Design decisions & rationale

- **Modal vs. route for task form:** implement as **routes** (`/tasks/new`, `/tasks/:id/edit`) for shareable/back-button-friendly URLs; can be rendered in a modal overlay later without changing routing.
- **Badges use colour + text** so status/priority is legible without relying on colour perception.
- **Overdue cue:** due date turns danger-red with an "Overdue" label when past and status ≠ done.
- **No design-tool lock-in:** mockups are hand-authored HTML/CSS (in `design/`) mirroring these tokens, so the React implementation is a faithful translation, and the artifacts stay in-repo and diffable.

## 8. Mockups

See [`design/`](../design/):
- `design/login.html` — Login & Register
- `design/dashboard.html` — Task dashboard with filters
- `design/task-form.html` — Create/edit task

These are static and self-contained (inline CSS) — open directly in a browser.
