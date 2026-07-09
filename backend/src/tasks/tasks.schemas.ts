import { z } from 'zod';

export const STATUSES = ['todo', 'in_progress', 'done'] as const;
export const PRIORITIES = ['low', 'medium', 'high'] as const;

// Accepts a valid YYYY-MM-DD calendar date, or null.
const dueDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD.')
  .refine((s) => !Number.isNaN(new Date(s + 'T00:00:00').getTime()), 'Invalid calendar date.')
  .nullable();

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(120, 'Title must be ≤ 120 characters.'),
  description: z.string().max(2000, 'Description must be ≤ 2000 characters.').nullish(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: dueDate.optional(),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required.').max(120, 'Title must be ≤ 120 characters.'),
    description: z.string().max(2000, 'Description must be ≤ 2000 characters.').nullable(),
    status: z.enum(STATUSES),
    priority: z.enum(PRIORITIES),
    dueDate,
  })
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, 'Provide at least one field to update.');

export const listQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  search: z.string().trim().min(1).optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
