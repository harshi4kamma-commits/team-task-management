import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '../types';

/**
 * AuthContext holds the current user and auth actions.
 *
 * Phase 1: structural scaffold with in-memory + localStorage user state.
 * Phase 3: login/register/logout are wired to the backend, the access token is
 * kept in memory, and an axios interceptor performs silent refresh on 401.
 */
interface AuthContextValue {
  user: User | null;
  initializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  // Phase 3 replaces this with a call to refresh the session on load.
  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        setUser(JSON.parse(stored) as User);
      } catch {
        localStorage.removeItem('user');
      }
    }
    setInitializing(false);
  }, []);

  // Placeholder implementations — replaced by real API calls in Phase 3.
  const login = async (email: string, _password: string) => {
    const u: User = { id: 0, email };
    setUser(u);
    localStorage.setItem('user', JSON.stringify(u));
  };

  const register = async (email: string, _password: string) => {
    const u: User = { id: 0, email };
    setUser(u);
    localStorage.setItem('user', JSON.stringify(u));
  };

  const logout = async () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider value={{ user, initializing, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
