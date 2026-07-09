import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

/**
 * In-memory access token. Deliberately NOT persisted to localStorage/sessionStorage
 * so an XSS payload cannot read a bearer credential. Lost on reload and restored
 * via the httpOnly refresh cookie (see AuthContext bootstrap).
 */
let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}
export function getAccessToken(): string | null {
  return accessToken;
}

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // send the httpOnly refresh cookie
});

// Attach the access token to every request when present.
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Endpoints that must NOT trigger the auto-refresh retry loop.
const NO_REFRESH_PATHS = ['/auth/refresh', '/auth/login', '/auth/register', '/auth/logout'];

// A single in-flight refresh shared by all callers — the 401-retry interceptor
// AND the session-restore bootstrap. Critical: refresh tokens rotate with
// reuse-detection server-side, so two concurrent refreshes with the same cookie
// would make the second look like a replayed (stolen) token and revoke the whole
// family. Collapsing concurrent refreshes into one network call prevents that.
let refreshPromise: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = api
      .post<{ accessToken: string }>('/auth/refresh')
      .then((res) => {
        setAccessToken(res.data.accessToken);
        return res.data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const status = error.response?.status;
    const url = original?.url ?? '';

    const isAuthFlow = NO_REFRESH_PATHS.some((p) => url.includes(p));
    if (status === 401 && original && !original._retried && !isAuthFlow) {
      original._retried = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original); // retry the original request
      } catch {
        setAccessToken(null);
        // Let the app know the session is gone so guards can redirect.
        window.dispatchEvent(new Event('auth:session-expired'));
      }
    }
    return Promise.reject(error);
  },
);
