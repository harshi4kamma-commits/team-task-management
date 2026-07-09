#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

/**
 * MCP server exposing http_get / http_post / http_put / http_delete tools that
 * call straight into the Team Task Manager Express backend, so it can be
 * exercised directly from an MCP client instead of curl/Postman.
 *
 * stdout is reserved for the MCP JSON-RPC transport -- all diagnostics below
 * go to stderr. Never console.log() in this file.
 */

const DEFAULT_BASE_URL = 'http://localhost:5000';
const BASE_URL = (process.env.API_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, '');

if (!process.env.API_BASE_URL) {
  process.stderr.write(
    `[api-mcp-server] API_BASE_URL not set, defaulting to ${DEFAULT_BASE_URL}. ` +
      `NOTE: this repo's backend actually defaults to PORT=4000 (see backend/.env.example). ` +
      `Set API_BASE_URL=http://localhost:4000 (or start the backend with PORT=5000) so the two agree.\n`,
  );
}

// --- minimal in-memory cookie jar -------------------------------------------
// The backend's refresh-token flow relies on an httpOnly cookie set by
// /api/auth/register and /api/auth/login. A bare fetch() drops Set-Cookie by
// default, so register -> refresh -> logout wouldn't chain together without
// this. Cleared on demand with the reset_session tool.
const cookieJar = new Map<string, string>();

function cookieHeader(): string | undefined {
  if (cookieJar.size === 0) return undefined;
  return [...cookieJar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
}

function storeCookies(setCookieValues: string[]): void {
  for (const raw of setCookieValues) {
    const pair = raw.split(';', 1)[0];
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    cookieJar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
  }
}

// --- request execution -------------------------------------------------------

interface RequestResult {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: unknown;
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

async function execute(
  method: Method,
  path: string,
  opts: { query?: Record<string, string>; headers?: Record<string, string>; body?: unknown } = {},
): Promise<RequestResult> {
  const url = new URL(path.startsWith('/') ? path : `/${path}`, `${BASE_URL}/`);
  if (opts.query) {
    for (const [key, value] of Object.entries(opts.query)) url.searchParams.set(key, value);
  }

  const headers: Record<string, string> = { ...opts.headers };
  const hasCookieHeader = Object.keys(headers).some((h) => h.toLowerCase() === 'cookie');
  const jarCookie = cookieHeader();
  if (jarCookie && !hasCookieHeader) headers['Cookie'] = jarCookie;

  let bodyToSend: string | undefined;
  if (opts.body !== undefined) {
    bodyToSend = JSON.stringify(opts.body);
    const hasContentType = Object.keys(headers).some((h) => h.toLowerCase() === 'content-type');
    if (!hasContentType) headers['Content-Type'] = 'application/json';
  }

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: bodyToSend });
  } catch (err) {
    throw new Error(
      `Could not reach ${url.toString()} -- is the backend running there? ` +
        `(${err instanceof Error ? err.message : String(err)})`,
    );
  }

  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (setCookies.length > 0) storeCookies(setCookies);

  const responseHeaders: Record<string, string> = {};
  res.headers.forEach((value, key) => {
    responseHeaders[key] = value;
  });

  const text = await res.text();
  let body: unknown = text;
  if ((res.headers.get('content-type') ?? '').includes('application/json') && text) {
    try {
      body = JSON.parse(text);
    } catch {
      // Not actually valid JSON despite the header -- surface the raw text.
    }
  }

  return { status: res.status, statusText: res.statusText, headers: responseHeaders, body };
}

function ok(result: RequestResult) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
    isError: result.status >= 400,
  };
}

function fail(err: unknown) {
  return {
    content: [{ type: 'text' as const, text: err instanceof Error ? err.message : String(err) }],
    isError: true,
  };
}

// --- server + tool schemas ----------------------------------------------------

const server = new McpServer({ name: 'api-mcp-server', version: '0.1.0' });

const pathSchema = z
  .string()
  .min(1)
  .describe('Request path relative to the backend, e.g. "/api/tasks" or "/api/auth/me".');
const querySchema = z
  .record(z.string())
  .optional()
  .describe('Query string parameters, e.g. { "status": "todo" }.');
const headersSchema = z
  .record(z.string())
  .optional()
  .describe('Extra request headers, e.g. { "Authorization": "Bearer <accessToken>" }.');
const bodySchema = z.any().optional().describe('JSON request body, sent as Content-Type: application/json.');

server.tool(
  'http_get',
  `GET request to the backend at ${BASE_URL}. Session cookies captured from prior calls ` +
    `(e.g. the refresh-token cookie set by /api/auth/login) are attached automatically.`,
  { path: pathSchema, query: querySchema, headers: headersSchema },
  async ({ path, query, headers }) => {
    try {
      return ok(await execute('GET', path, { query, headers }));
    } catch (err) {
      return fail(err);
    }
  },
);

server.tool(
  'http_post',
  `POST request to the backend at ${BASE_URL}. Session cookies are attached automatically and any ` +
    `new Set-Cookie in the response is captured for later calls.`,
  { path: pathSchema, body: bodySchema, headers: headersSchema },
  async ({ path, body, headers }) => {
    try {
      return ok(await execute('POST', path, { body, headers }));
    } catch (err) {
      return fail(err);
    }
  },
);

server.tool(
  'http_put',
  `PUT request to the backend at ${BASE_URL}. Session cookies are attached automatically and any ` +
    `new Set-Cookie in the response is captured for later calls.`,
  { path: pathSchema, body: bodySchema, headers: headersSchema },
  async ({ path, body, headers }) => {
    try {
      return ok(await execute('PUT', path, { body, headers }));
    } catch (err) {
      return fail(err);
    }
  },
);

server.tool(
  'http_delete',
  `DELETE request to the backend at ${BASE_URL}. Session cookies captured from prior calls are ` +
    `attached automatically.`,
  { path: pathSchema, query: querySchema, headers: headersSchema },
  async ({ path, query, headers }) => {
    try {
      return ok(await execute('DELETE', path, { query, headers }));
    } catch (err) {
      return fail(err);
    }
  },
);

server.tool(
  'reset_session',
  'Clears the in-memory cookie jar (e.g. drop the refresh-token cookie to test as a logged-out client).',
  {},
  async () => {
    cookieJar.clear();
    return { content: [{ type: 'text' as const, text: 'Session cookies cleared.' }] };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
process.stderr.write(`[api-mcp-server] ready, proxying HTTP requests to ${BASE_URL}\n`);
