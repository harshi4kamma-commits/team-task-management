import { Router } from 'express';
import { tasksController } from './tasks.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const tasksRouter = Router();

// Every task route requires authentication and is scoped to req.user.
tasksRouter.use(requireAuth);

tasksRouter.post('/', asyncHandler(tasksController.create));
tasksRouter.get('/', asyncHandler(tasksController.list));
tasksRouter.get('/:id', asyncHandler(tasksController.getOne));
tasksRouter.put('/:id', asyncHandler(tasksController.update));
tasksRouter.delete('/:id', asyncHandler(tasksController.remove));
