import 'dotenv/config';

/** Reads and validates required configuration from the environment. */
function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const NODE_ENV = process.env.NODE_ENV ?? 'development';

export const env = {
  NODE_ENV,
  isProd: NODE_ENV === 'production',
  isTest: NODE_ENV === 'test',
  PORT: Number(process.env.PORT ?? 4000),
  // In test we allow a default secret so the suite runs without a .env file.
  ACCESS_TOKEN_SECRET:
    NODE_ENV === 'test'
      ? (process.env.ACCESS_TOKEN_SECRET ?? 'test-secret-not-for-production')
      : required('ACCESS_TOKEN_SECRET'),
  ACCESS_TOKEN_TTL: process.env.ACCESS_TOKEN_TTL ?? '15m',
  REFRESH_TOKEN_TTL_DAYS: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
  // In test, use an in-memory database so runs are isolated and leave no file.
  DATABASE_FILE:
    NODE_ENV === 'test'
      ? ':memory:'
      : (process.env.DATABASE_FILE ?? './data/app.sqlite'),
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
} as const;
