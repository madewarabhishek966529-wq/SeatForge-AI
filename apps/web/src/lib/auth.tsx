import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthSession, CurrentUser, Role } from '@seatforge/shared-types';
import { apiRequest, setCsrfToken } from './api';

type ThemePref = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  themePref: ThemePref;
  resolvedTheme: 'light' | 'dark';
  setThemePref: (next: ThemePref) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themePref: 'system',
  resolvedTheme: 'light',
  setThemePref: () => {},
});

function resolveTheme(pref: ThemePref): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themePref, setPref] = useState<ThemePref>(() => {
    try {
      const saved = localStorage.getItem('sf-theme');
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {}
    return 'system';
  });
  const [resolvedTheme, setResolved] = useState<'light' | 'dark'>(() => resolveTheme(themePref));

  const setThemePref = useCallback((next: ThemePref) => {
    setPref(next);
    try {
      localStorage.setItem('sf-theme', next);
    } catch {}
    const r = resolveTheme(next);
    setResolved(r);
    document.documentElement.setAttribute('data-theme', r);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolveTheme(themePref));
    if (themePref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const r = mq.matches ? 'dark' : 'light';
      setResolved(r);
      document.documentElement.setAttribute('data-theme', r);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [themePref]);

  return (
    <ThemeContext.Provider value={{ themePref, resolvedTheme, setThemePref }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

interface AuthContextValue {
  user: CurrentUser | null;
  loading: boolean;
  online: boolean;
  login: (email: string, password: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  online: true,
  login: async () => {
    throw new Error('Not initialized');
  },
  logout: async () => {},
  refresh: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await apiRequest<AuthSession>('/auth/me');
      setCsrfToken(data.csrfToken);
      setUser(data.user);
    } catch {
      setUser(null);
      setCsrfToken('');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiRequest<AuthSession>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setCsrfToken(data.csrfToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {}
    setCsrfToken('');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, online, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export function canRole(user: CurrentUser | null, allowed: Role[]): boolean {
  return Boolean(user && allowed.includes(user.role));
}
