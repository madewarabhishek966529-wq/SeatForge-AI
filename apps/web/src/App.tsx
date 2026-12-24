import React, { lazy, Suspense } from 'react';
import { AuthProvider, ThemeProvider, useAuth } from './lib/auth';
import { matchRoute, RouterProvider, useRouter } from './lib/router';
import { AppShell, ForbiddenPage } from './components/AppShell';
import { Skeleton, ToastProvider } from './components/UI';

const LoginScreen = lazy(() => import('./screens/LoginScreen'));
const DashboardScreen = lazy(() => import('./screens/DashboardScreen'));
const SessionsScreen = lazy(() => import('./screens/SessionsScreen'));
const CandidateImportScreen = lazy(() => import('./screens/CandidateImportScreen'));
const CandidatesScreen = lazy(() => import('./screens/CandidatesScreen'));
const RoomsScreen = lazy(() => import('./screens/RoomsScreen'));
const RoomEditorScreen = lazy(() => import('./screens/RoomEditorScreen'));
const AllocationConfigScreen = lazy(() => import('./screens/AllocationConfigScreen'));
const AllocationResultsScreen = lazy(() => import('./screens/AllocationResultsScreen'));
const AvailabilityScreen = lazy(() => import('./screens/AvailabilityScreen'));
const RosterScreen = lazy(() => import('./screens/RosterScreen'));
const PublishScreen = lazy(() => import('./screens/PublishScreen'));
const ExportCenterScreen = lazy(() => import('./screens/ExportCenterScreen'));
const UsersScreen = lazy(() => import('./screens/UsersScreen'));
const AuditLogScreen = lazy(() => import('./screens/AuditLogScreen'));
const SettingsScreen = lazy(() => import('./screens/SettingsScreen'));

function RouteFallback() {
  return (
    <div className="sf-stack" style={{ padding: 8 }}>
      <Skeleton height={32} width="260px" />
      <Skeleton height={160} />
      <Skeleton height={120} />
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();
  const { pathname, navigate } = useRouter();

  if (loading) {
    return (
      <div className="sf-login-page">
        <div className="sf-login-card sf-stack">
          <Skeleton height={28} width="160px" />
          <Skeleton height={38} />
          <Skeleton height={38} />
        </div>
      </div>
    );
  }

  if (!user || user.mustChangePassword || pathname === '/login') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <LoginScreen />
      </Suspense>
    );
  }

  const renderScreen = () => {
    if (pathname === '/') return <DashboardScreen />;
    if (pathname === '/sessions') {
      return user.role === 'INVIGILATOR' ? <ForbiddenPage resource="exam sessions" /> : <SessionsScreen />;
    }
    if (pathname === '/rooms') {
      return user.role === 'INVIGILATOR' || user.role === 'VIEWER_AUDITOR' ? <ForbiddenPage resource="rooms" /> : <RoomsScreen />;
    }
    const roomMatch = matchRoute('/rooms/:roomId', pathname);
    if (roomMatch) {
      return user.role === 'INVIGILATOR' || user.role === 'VIEWER_AUDITOR' ? <ForbiddenPage resource="room seat maps" /> : <RoomEditorScreen roomId={roomMatch.roomId!} />;
    }
    if (pathname === '/availability') {
      return user.role === 'EXAM_COORDINATOR' || user.role === 'INVIGILATOR' ? <AvailabilityScreen /> : <ForbiddenPage resource="availability" />;
    }
    if (pathname === '/users') return <UsersScreen />;
    if (pathname === '/audit') return <AuditLogScreen />;
    if (pathname === '/settings') return <SettingsScreen />;

    const impMatch = matchRoute('/sessions/:sessionId/import', pathname);
    if (impMatch) return <CandidateImportScreen sessionId={impMatch.sessionId!} />;

    const candMatch = matchRoute('/sessions/:sessionId/candidates', pathname);
    if (candMatch) return user.role === 'ADMINISTRATOR' || user.role === 'EXAM_COORDINATOR' ? <CandidatesScreen sessionId={candMatch.sessionId!} /> : <ForbiddenPage resource="candidates" />;

    const cfgMatch = matchRoute('/sessions/:sessionId/allocation-config', pathname);
    if (cfgMatch) return user.role === 'ADMINISTRATOR' || user.role === 'EXAM_COORDINATOR' ? <AllocationConfigScreen sessionId={cfgMatch.sessionId!} /> : <ForbiddenPage resource="allocation config" />;

    const resMatch = matchRoute('/sessions/:sessionId/allocation-results', pathname);
    if (resMatch) return user.role === 'ADMINISTRATOR' || user.role === 'EXAM_COORDINATOR' ? <AllocationResultsScreen sessionId={resMatch.sessionId!} /> : <ForbiddenPage resource="allocation results" />;

    const rosMatch = matchRoute('/sessions/:sessionId/roster', pathname);
    if (rosMatch) return user.role === 'ADMINISTRATOR' || user.role === 'EXAM_COORDINATOR' ? <RosterScreen sessionId={rosMatch.sessionId!} /> : <ForbiddenPage resource="roster preview" />;

    const pubMatch = matchRoute('/sessions/:sessionId/publish', pathname);
    if (pubMatch) return user.role === 'INVIGILATOR' ? <ForbiddenPage resource="publishing" /> : <PublishScreen sessionId={pubMatch.sessionId!} />;

    const expMatch = matchRoute('/sessions/:sessionId/exports', pathname);
    if (expMatch) return <ExportCenterScreen sessionId={expMatch.sessionId!} />;

    navigate('/', { replace: true });
    return <DashboardScreen />;
  };

  return (
    <AppShell>
      <Suspense fallback={<RouteFallback />}>{renderScreen()}</Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider>
            <AppRoutes />
          </RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
