import { AxiosError } from 'axios';
import type { User } from '../types';
import { api, refreshAccessToken, setAccessToken } from './client';

interface AuthResponse {
  user: User;
  accessToken: string;
}

/** Maps a backend `{ error: { message } }` (or network failure) to a plain Error. */
export function toAuthError(err: unknown): Error {
  if (err instanceof AxiosError) {
    const message = (err.response?.data as { error?: { message?: string } } | undefined)?.error?.message;
    if (message) return new Error(message);
    if (!err.response) return new Error('Something went wrong. Please try again.');
  }
  return new Error('Something went wrong. Please try again.');
}

export const authApi = {
  async register(email: string, password: string): Promise<User> {
    try {
      const { data } = await api.post<AuthResponse>('/auth/register', { email, password });
      setAccessToken(data.accessToken);
      return data.user;
    } catch (err) {
      throw toAuthError(err);
    }
  },

  async login(email: string, password: string): Promise<User> {
    try {
      const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
      setAccessToken(data.accessToken);
      return data.user;
    } catch (err) {
      throw toAuthError(err);
    }
  },

  /** Restores a session from the httpOnly refresh cookie. Returns the user, or null if not authenticated.
   *  Uses the shared single-flight refresh so React StrictMode's double-mount (or any concurrent caller)
   *  issues only ONE refresh request — avoiding a rotation/reuse-detection race. */
  async restoreSession(): Promise<User | null> {
    try {
      await refreshAccessToken();
      const me = await api.get<{ user: User }>('/auth/me');
      return me.data.user;
    } catch {
      setAccessToken(null);
      return null;
    }
  },

  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout; we clear client state regardless.
    } finally {
      setAccessToken(null);
    }
  },
};
