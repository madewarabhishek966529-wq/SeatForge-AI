import React, { useEffect, useState } from 'react';
import type { ExamSession, Role } from '@seatforge/shared-types';
import { apiRequest } from '../lib/api';
import { useAuth, useTheme } from '../lib/auth';
import { useRouter } from '../lib/router';
import {
  IconAlert,
  IconCalendar,
  IconClipboard,
  IconClock,
  IconDashboard,
  IconFile,
  IconGrid,
  IconHistory,
  IconLock,
  IconLogout,
  IconMoon,
  IconRoom,
  IconSend,
  IconSettings,
  IconSliders,
  IconSun,
  IconUpload,
  IconUsers,
} from './Icons';
import { Button, StatusPill } from './UI';

interface NavEntry {
  id: string;
  label: string;
  path: string;
  icon: React.ReactNode;
  roles: Role[];
  group: 'Core' | 'Session' | 'Admin';
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout, online } = useAuth();
  const { resolvedTheme, setThemePref } = useTheme();
  const { pathname, navigate } = useRouter();
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    try {
      return localStorage.getItem('sf-active-session') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (!user || user.role === 'INVIGILATOR') return;
    apiRequest<{ items: ExamSession[] }>('/sessions?pageSize=50')
      .then((res) => {
        setSessions(res.items);
        if (res.items.length > 0 && !res.items.some((s) => s.id === activeSessionId)) {
          setActiveSessionId(res.items[0]!.id);
          try {
            localStorage.setItem('sf-active-session', res.items[0]!.id);
          } catch {}
        }
      })
      .catch(() => {});
  }, [user, pathname]);

  if (!user) return <>{children}</>;

  const sid = activeSessionId || sessions[0]?.id || 'none';
  const navEntries: NavEntry[] = [
    { id: 'dash', label: 'Dashboard', path: '/', icon: <IconDashboard />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'INVIGILATOR', 'VIEWER_AUDITOR'], group: 'Core' },
    { id: 'sessions', label: 'Exam Sessions', path: '/sessions', icon: <IconCalendar />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'], group: 'Core' },
    { id: 'rooms', label: 'Rooms & Seat Maps', path: '/rooms', icon: <IconRoom />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR'], group: 'Core' },
    { id: 'avail', label: 'Availability', path: '/availability', icon: <IconClock />, roles: ['EXAM_COORDINATOR', 'INVIGILATOR'], group: 'Core' },

    ...(sid !== 'none'
      ? [
          { id: 'import', label: 'Candidate Import', path: `/sessions/${sid}/import`, icon: <IconUpload />, roles: ['EXAM_COORDINATOR'] as Role[], group: 'Session' as const },
          { id: 'cands', label: 'Candidates', path: `/sessions/${sid}/candidates`, icon: <IconUsers />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR'] as Role[], group: 'Session' as const },
          { id: 'cfg', label: 'Allocation Config', path: `/sessions/${sid}/allocation-config`, icon: <IconSliders />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR'] as Role[], group: 'Session' as const },
          { id: 'res', label: 'Allocation Results', path: `/sessions/${sid}/allocation-results`, icon: <IconGrid />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR'] as Role[], group: 'Session' as const },
          { id: 'roster', label: 'Roster Preview', path: `/sessions/${sid}/roster`, icon: <IconClipboard />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR'] as Role[], group: 'Session' as const },
          { id: 'pub', label: 'Publish & Versions', path: `/sessions/${sid}/publish`, icon: <IconSend />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'] as Role[], group: 'Session' as const },
          { id: 'exp', label: 'Export Center', path: `/sessions/${sid}/exports`, icon: <IconFile />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR', 'INVIGILATOR'] as Role[], group: 'Session' as const },
        ]
      : []),

    { id: 'users', label: 'Users & Roles', path: '/users', icon: <IconUsers />, roles: ['ADMINISTRATOR'], group: 'Admin' },
    { id: 'audit', label: 'Audit Log', path: '/audit', icon: <IconHistory />, roles: ['ADMINISTRATOR', 'VIEWER_AUDITOR'], group: 'Admin' },
    { id: 'settings', label: 'Settings', path: '/settings', icon: <IconSettings />, roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'INVIGILATOR', 'VIEWER_AUDITOR'], group: 'Admin' },
  ];

  const visible = navEntries.filter((e) => e.roles.includes(user.role));
  const groups: Array<'Core' | 'Session' | 'Admin'> = ['Core', 'Session', 'Admin'];

  const roleLabel: Record<Role, string> = {
    ADMINISTRATOR: 'Administrator',
    EXAM_COORDINATOR: 'Coordinator',
    INVIGILATOR: 'Invigilator',
    VIEWER_AUDITOR: 'Auditor',
  };

  const handleSessionChange = (nextId: string) => {
    setActiveSessionId(nextId);
    try {
      localStorage.setItem('sf-active-session', nextId);
    } catch {}
    if (pathname.startsWith('/sessions/') && pathname.split('/').length > 3) {
      const rest = pathname.split('/').slice(3).join('/');
      navigate(`/sessions/${nextId}/${rest}`);
    }
  };

  const mobileTabs = visible.slice(0, 5);

  return (
    <div className="sf-shell">
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <aside className="sf-sidenav" aria-label="Main navigation">
        <a
          href="/"
          className="sf-brand"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
        >
          <span className="sf-brand-mark">
            <IconGrid size={17} />
          </span>
          <span className="sf-brand-text">
            SeatForge
            <span className="sf-brand-sub">Rack It Up 2026</span>
          </span>
        </a>

        {groups.map((grp) => {
          const items = visible.filter((x) => x.group === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp} className="sf-nav-group">
              <div className="sf-nav-label">{grp}</div>
              {items.map((item) => {
                const active = item.path === '/' ? pathname === '/' : pathname === item.path || (item.path !== '/sessions' && pathname.startsWith(item.path));
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="sf-nav-item"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => navigate(item.path)}
                    title={item.label}
                  >
                    {item.icon}
                    <span className="sf-nav-text">{item.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </aside>

      <div className="sf-main-wrap">
        <header className="sf-topbar">
          <div className="sf-topbar-left">
            {sessions.length > 0 && user.role !== 'INVIGILATOR' && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                <span className="muted" style={{ whiteSpace: 'nowrap' }}>Session:</span>
                <select
                  className="sf-select"
                  style={{ height: 32, minWidth: 180, maxWidth: 280 }}
                  value={activeSessionId}
                  onChange={(e) => handleSessionChange(e.target.value)}
                  aria-label="Active exam session"
                >
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.examDate})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="sf-topbar-right">
            <Button
              variant="ghost"
              className="sf-btn-icon"
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={() => setThemePref(resolvedTheme === 'dark' ? 'light' : 'dark')}
            >
              {resolvedTheme === 'dark' ? <IconSun /> : <IconMoon />}
            </Button>
            <StatusPill tone="info">{roleLabel[user.role]}</StatusPill>
            <span style={{ fontWeight: 500, fontSize: 13 }} className="sf-nav-text">{user.fullName}</span>
            <Button
              variant="ghost"
              size="sm"
              icon={<IconLogout size={15} />}
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
            >
              Sign out
            </Button>
          </div>
        </header>

        {!online && (
          <div className="sf-offline-bar" role="status">
            <IconAlert size={16} />
            You are offline. Viewing cached data — mutating actions require a connection.
          </div>
        )}

        <main id="main-content" className="sf-content">
          {children}
        </main>
      </div>

      <nav className="sf-bottom-nav" aria-label="Mobile navigation">
        {mobileTabs.map((item) => {
          const active = item.path === '/' ? pathname === '/' : pathname.startsWith(item.path);
          return (
            <button
              key={item.id}
              type="button"
              className="sf-bottom-tab"
              aria-current={active ? 'page' : undefined}
              onClick={() => navigate(item.path)}
            >
              {item.icon}
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function ForbiddenPage({ resource = 'this page' }: { resource?: string }) {
  const { navigate } = useRouter();
  return (
    <div className="sf-card" style={{ textAlign: 'center', padding: '56px 24px', maxWidth: 520, margin: '40px auto' }}>
      <IconLock size={32} className="muted" />
      <h1 style={{ fontSize: 20, margin: '12px 0 6px' }}>Access restricted</h1>
      <p className="muted" style={{ marginBottom: 20 }}>
        Your role does not have permission to access {resource}.
      </p>
      <Button variant="primary" onClick={() => navigate('/')}>Back to dashboard</Button>
    </div>
  );
}
