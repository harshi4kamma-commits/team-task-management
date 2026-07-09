import { db } from '../db/index.js';
import type { CreateTaskInput, ListQuery, UpdateTaskInput } from './tasks.schemas.js';

interface TaskRow {
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const insertStmt = db.prepare(
  `INSERT INTO tasks (user_id, title, description, status, priority, due_date)
   VALUES (@user_id, @title, @description, @status, @priority, @due_date)`,
);
const byIdStmt = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?');
const deleteStmt = db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?');

export const tasksRepo = {
  create(userId: number, input: CreateTaskInput): Task {
    const info = insertStmt.run({
      user_id: userId,
      title: input.title,
      description: input.description ?? null,
      status: input.status ?? 'todo',
      priority: input.priority ?? 'medium',
      due_date: input.dueDate ?? null,
    });
    return toTask(byIdStmt.get(info.lastInsertRowid, userId) as TaskRow);
  },

  /** Lists a user's tasks with optional filters. All params are bound, never interpolated. */
  list(userId: number, filters: ListQuery): Task[] {
    const clauses = ['user_id = ?'];
    const params: unknown[] = [userId];
    if (filters.status) {
      clauses.push('status = ?');
      params.push(filters.status);
    }
    if (filters.priority) {
      clauses.push('priority = ?');
      params.push(filters.priority);
    }
    if (filters.search) {
      clauses.push('LOWER(title) LIKE ?');
      params.push(`%${filters.search.toLowerCase()}%`);
    }
    const rows = db
      .prepare(
        `SELECT * FROM tasks WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC, id DESC`,
      )
      .all(...params) as TaskRow[];
    return rows.map(toTask);
  },

  findById(userId: number, id: number): Task | undefined {
    const row = byIdStmt.get(id, userId) as TaskRow | undefined;
    return row ? toTask(row) : undefined;
  },

  /** Updates only the provided fields. Returns the updated task, or undefined if not owned/absent. */
  update(userId: number, id: number, input: UpdateTaskInput): Task | undefined {
    const existing = byIdStmt.get(id, userId) as TaskRow | undefined;
    if (!existing) return undefined;

    const fields: string[] = [];
    const params: unknown[] = [];
    const map: Record<string, unknown> = {
      title: input.title,
      description: input.description,
      status: input.status,
      priority: input.priority,
      due_date: input.dueDate,
    };
    for (const [col, value] of Object.entries(map)) {
      if (value !== undefined) {
        fields.push(`${col} = ?`);
        params.push(value);
      }
    }
    fields.push("updated_at = datetime('now')");
    params.push(id, userId);

    db.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`).run(...params);
    return toTask(byIdStmt.get(id, userId) as TaskRow);
  },

  remove(userId: number, id: number): boolean {
    return deleteStmt.run(id, userId).changes > 0;
  },
};
