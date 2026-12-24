import React, { createContext, startTransition, useCallback, useContext, useEffect, useState } from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  setDirtyGuard: (isDirty: boolean, message?: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  pathname: '/',
  search: '',
  navigate: () => {},
  setDirtyGuard: () => {},
});

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [loc, setLoc] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  }));
  const dirtyRef = React.useRef<{ dirty: boolean; msg: string }>({
    dirty: false,
    msg: 'You have unsaved changes. Leave this page anyway?',
  });

  useEffect(() => {
    const onPop = () => {
      startTransition(() => {
        setLoc({ pathname: window.location.pathname || '/', search: window.location.search || '' });
      });
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current.dirty) {
        e.preventDefault();
        e.returnValue = dirtyRef.current.msg;
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    if (dirtyRef.current.dirty && !window.confirm(dirtyRef.current.msg)) return;
    dirtyRef.current.dirty = false;
    if (opts?.replace) window.history.replaceState({}, '', to);
    else window.history.pushState({}, '', to);
    const url = new URL(to, window.location.origin);
    startTransition(() => {
      setLoc({ pathname: url.pathname, search: url.search });
    });
  }, []);

  const setDirtyGuard = useCallback((dirty: boolean, message?: string) => {
    dirtyRef.current = {
      dirty,
      msg: message || 'You have unsaved changes. Leave this page anyway?',
    };
  }, []);

  return (
    <RouterContext.Provider value={{ pathname: loc.pathname, search: loc.search, navigate, setDirtyGuard }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  return useContext(RouterContext);
}

export function matchRoute(pattern: string, pathname: string): Record<string, string> | null {
  const patParts = pattern.split('/').filter(Boolean);
  const pathParts = pathname.split('/').filter(Boolean);
  if (patParts.length !== pathParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patParts.length; i++) {
    const p = patParts[i]!;
    const v = pathParts[i]!;
    if (p.startsWith(':')) params[p.slice(1)] = decodeURIComponent(v);
    else if (p !== v) return null;
  }
  return params;
}
