import type { Request, Response } from 'express';
import { ApiError } from '../utils/errors.js';
import { tasksRepo } from './tasks.repo.js';
import { createTaskSchema, listQuerySchema, updateTaskSchema } from './tasks.schemas.js';

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw ApiError.notFound('Task not found.');
  return id;
}

export const tasksController = {
  async create(req: Request, res: Response): Promise<void> {
    const input = createTaskSchema.parse(req.body);
    const task = tasksRepo.create(req.user!.sub, input);
    res.status(201).json({ task });
  },

  async list(req: Request, res: Response): Promise<void> {
    const filters = listQuerySchema.parse(req.query);
    const tasks = tasksRepo.list(req.user!.sub, filters);
    res.status(200).json({ tasks });
  },

  async getOne(req: Request, res: Response): Promise<void> {
    const id = parseId(req.params.id);
    const task = tasksRepo.findById(req.user!.sub, id);
    if (!task) throw ApiError.notFound('Task not found.');
    res.status(200).json({ task });
  },

  async update(req: Request, res: Response): Promise<void> {
    const id = parseId(req.params.id);
    const input = updateTaskSchema.parse(req.body);
    const task = tasksRepo.update(req.user!.sub, id, input);
    if (!task) throw ApiError.notFound('Task not found.');
    res.status(200).json({ task });
  },

  async remove(req: Request, res: Response): Promise<void> {
    const id = parseId(req.params.id);
    const deleted = tasksRepo.remove(req.user!.sub, id);
    if (!deleted) throw ApiError.notFound('Task not found.');
    res.status(204).send();
  },
};
