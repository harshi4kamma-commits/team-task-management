import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { env } from './config/env.js';
import { authRouter } from './auth/auth.routes.js';
import { tasksRouter } from './tasks/tasks.routes.js';
import { ApiError, errorHandler } from './utils/errors.js';

/** Builds the Express app. Exported separately from the server so tests can
 *  import it and drive it with supertest without opening a port. */
export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true, // allow the refresh-token cookie
    }),
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRouter);
  app.use('/api/tasks', tasksRouter);

  // 404 for unknown routes.
  app.use((_req, _res, next) => next(ApiError.notFound('Route not found.')));

  app.use(errorHandler);
  return app;
}
