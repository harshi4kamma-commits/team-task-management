# 04 — Task CRUD Specification

**Phase 4 deliverable.** Written before the CRUD code. Defines the data model, endpoints, and validation for task management, all **scoped to the authenticated user**.

## 1. Objective

Task CRUD end-to-end (API + UI), scoped to the logged-in user: **create, list (with at least one filter), update, delete**, with server-side validation and meaningful error responses.

## 2. Data model (SQLite `tasks`)

Created in the boot schema (Phase 2). One row per task, owned by a user.

| Column | Type | Notes |
|--------|------|-------|
| `id` | INTEGER PK | autoincrement |
| `user_id` | INTEGER FK → users.id | `ON DELETE CASCADE`; **ownership** |
| `title` | TEXT NOT NULL | 1–120 chars |
| `description` | TEXT NULL | ≤ 2000 chars |
| `status` | TEXT NOT NULL | `todo` \| `in_progress` \| `done` (default `todo`) |
| `priority` | TEXT NOT NULL | `low` \| `medium` \| `high` (default `medium`) |
| `due_date` | TEXT NULL | `YYYY-MM-DD` or null |
| `created_at` | TEXT | `datetime('now')` |
| `updated_at` | TEXT | bumped on every update |

**API shape (camelCase):** `{ id, title, description, status, priority, dueDate, createdAt, updatedAt }`. `user_id` is never exposed.

## 3. Endpoints

Base path `/api/tasks`. **All require a valid access token** (`requireAuth`) and operate **only** on rows where `user_id = req.user.sub`.

| Method | Path | Body / query | Success | Notes |
|--------|------|--------------|---------|-------|
| POST | `/api/tasks` | `{ title, description?, status?, priority?, dueDate? }` | `201 { task }` | Creates for current user. |
| GET | `/api/tasks` | `?status=&priority=&search=` | `200 { tasks }` | **Filters** (see §5). Newest first. |
| GET | `/api/tasks/:id` | — | `200 { task }` | `404` if not owned/absent. |
| PUT | `/api/tasks/:id` | `{ title?, description?, status?, priority?, dueDate? }` | `200 { task }` | Partial update; bumps `updated_at`. |
| DELETE | `/api/tasks/:id` | — | `204` | `404` if not owned/absent. |

## 4. Ownership & isolation (security)

- Every statement is parameterized by `user_id`. A task belonging to another user is treated as **not found**: `GET/PUT/DELETE /api/tasks/:id` for someone else's id returns **`404 NOT_FOUND`**, not `403` — so the API never reveals that another user's task id exists.
- There is no endpoint to list or access tasks across users.

## 5. Filtering (list)

At least the **status filter** is required by the brief; we also support priority and a title search:

- `status` = `todo` | `in_progress` | `done` — exact match (invalid value → `400`).
- `priority` = `low` | `medium` | `high` — exact match (invalid value → `400`).
- `search` = substring match on `title` (case-insensitive).
- Absent/blank filter params are ignored. Results ordered by `created_at DESC, id DESC`.

## 6. Validation rules (server-side, zod)

| Field | Create | Update | Rule |
|-------|--------|--------|------|
| `title` | required | optional | non-empty after trim, ≤ 120 chars |
| `description` | optional | optional | string ≤ 2000, or null |
| `status` | optional (default `todo`) | optional | one of the enum |
| `priority` | optional (default `medium`) | optional | one of the enum |
| `dueDate` | optional | optional | `YYYY-MM-DD` (valid calendar date) or null |

- Update requires **at least one** field.
- Validation failures → `400 VALIDATION_ERROR` with `details` (field + message).
- Unknown body fields are stripped (not rejected).

## 7. Error responses

Same envelope as auth (`{ error: { code, message, details? } }`):

| HTTP | code | When |
|------|------|------|
| 400 | `VALIDATION_ERROR` | Body/query fails schema. |
| 401 | `UNAUTHENTICATED` | Missing/invalid access token. |
| 404 | `NOT_FOUND` | Task id absent or owned by another user. |
| 500 | `INTERNAL` | Unexpected error. |

## 8. Frontend integration

- `src/api/tasks.ts`: `list(filters)`, `get(id)`, `create(input)`, `update(id, input)`, `remove(id)` via the shared axios client (so auth headers + refresh apply automatically).
- **Dashboard** (`DashboardPage`): replace Phase 1 sample data with `list()`; the status/priority filters call the API (server-side filtering); loading + empty + error states.
- **Task form** (`TaskFormPage`): create → `POST`; edit → `get(id)` to prefill then `PUT`; server validation errors surfaced inline.
- **Delete**: confirm dialog → `remove(id)` → refresh list.
- Optimistic vs. refetch: after create/update/delete, **refetch the list** (simple, always consistent) — acceptable for this scale.
