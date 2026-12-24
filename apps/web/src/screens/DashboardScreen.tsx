import React, { useEffect, useState } from 'react';
import type { MyDuty, SessionPipeline } from '@seatforge/shared-types';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { IconCalendar, IconClock, IconRoom } from '../components/Icons';
import { Banner, Button, EmptyState, PageHeader, Skeleton, StatCard, StatusPill } from '../components/UI';

interface DashboardPayload {
  sessions: SessionPipeline[];
  myDuties: MyDuty[];
  summary?: {
    totalSessions: number;
    totalCandidates: number;
    totalRooms: number;
    totalUsers: number;
    publishedVersions: number;
  };
}

function stepTone(state: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (state === 'READY' || state === 'PUBLISHED') return 'success';
  if (state === 'STALE' || state === 'DRAFT_OPEN') return 'warning';
  if (state === 'INFEASIBLE' || state === 'FAILED') return 'danger';
  if (state === 'IN_PROGRESS') return 'info';
  return 'neutral';
}

export default function DashboardScreen() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<DashboardPayload>('/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err : new ApiError(500, 'INTERNAL_ERROR', 'Failed to load dashboard')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="sf-stack">
        <Skeleton height={36} width="260px" />
        <div className="sf-grid-4">
          <Skeleton height={96} /><Skeleton height={96} /><Skeleton height={96} /><Skeleton height={96} />
        </div>
        <Skeleton height={220} />
      </div>
    );
  }

  if (error) {
    return <Banner tone="danger" title="Could not load dashboard" requestId={error.requestId}>{error.message}</Banner>;
  }

  if (user?.role === 'INVIGILATOR') {
    const duties = data?.myDuties ?? [];
    return (
      <div className="sf-stack">
        <PageHeader
          title="My Examination Duties"
          description="Published room assignments scoped exclusively to your account."
          actions={<Button variant="primary" icon={<IconClock size={16} />} onClick={() => navigate('/availability')}>Update availability</Button>}
        />
        {duties.length === 0 ? (
          <EmptyState
            icon={<IconCalendar size={28} />}
            title="No published duties assigned yet"
            description="Once a coordinator publishes a plan including your availability, your assigned rooms and timings will appear here."
            action={<Button onClick={() => navigate('/availability')}>Set my availability</Button>}
          />
        ) : (
          <div className="sf-grid-2">
            {duties.map((d) => (
              <div key={`${d.sessionId}-${d.roomId}`} className="sf-card sf-stack" style={{ gap: 10 }}>
                <div className="sf-between">
                  <strong>{d.sessionName}</strong>
                  <StatusPill tone="success">Published v{d.versionNumber}</StatusPill>
                </div>
                <div className="sf-row muted" style={{ fontSize: 13 }}>
                  <IconRoom size={15} /> {d.roomName} · {d.building}
                </div>
                <div className="sf-row muted tabular" style={{ fontSize: 13 }}>
                  <IconClock size={15} /> {d.startsAt.slice(0, 10)} · {d.startsAt.slice(11, 16)}–{d.endsAt.slice(11, 16)} UTC
                </div>
                <div className="sf-between">
                  <span className="muted tabular">{d.candidateCount} seated candidates</span>
                  <Button size="sm" onClick={() => navigate(`/sessions/${d.sessionId}/exports`)}>Download duty slip</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const sessions = data?.sessions ?? [];
  const summary = data?.summary;

  return (
    <div className="sf-stack">
      <PageHeader
        title="Operations Dashboard"
        description={`Welcome back, ${user?.fullName}. Overview of exam planning pipelines and published snapshots.`}
        actions={
          user?.role === 'EXAM_COORDINATOR' || user?.role === 'ADMINISTRATOR' ? (
            <Button variant="primary" onClick={() => navigate('/sessions')}>Manage sessions</Button>
          ) : undefined
        }
      />

      <div className="sf-grid-4">
        <StatCard label="Active Sessions" value={summary?.totalSessions ?? sessions.length} meta="Non-archived" />
        <StatCard label="Total Candidates" value={summary?.totalCandidates ?? 0} meta="Across active sessions" />
        <StatCard label="Configured Rooms" value={summary?.totalRooms ?? 0} meta="With seat maps" />
        <StatCard label="Published Versions" value={summary?.publishedVersions ?? 0} meta="Immutable snapshots" />
      </div>

      <section className="sf-stack">
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Session Pipeline</h2>
        {sessions.length === 0 ? (
          <EmptyState
            icon={<IconCalendar size={28} />}
            title={user?.role === 'VIEWER_AUDITOR' ? 'No published plans yet' : 'No exam sessions yet'}
            description={
              user?.role === 'VIEWER_AUDITOR'
                ? 'Published immutable examination plans will appear here once coordinators publish them.'
                : 'Create your first exam session to import candidates, run deterministic allocations, and publish rosters.'
            }
            action={user?.role !== 'VIEWER_AUDITOR' ? <Button variant="primary" onClick={() => navigate('/sessions')}>Create session</Button> : undefined}
          />
        ) : (
          <div className="sf-stack">
            {sessions.map((s) => (
              <div key={s.sessionId} className="sf-card">
                <div className="sf-between" style={{ marginBottom: 14 }}>
                  <div>
                    <div className="sf-row">
                      <strong style={{ fontSize: 15.5 }}>{s.name}</strong>
                      <StatusPill tone={stepTone(s.status)}>{s.status}</StatusPill>
                      {s.activeVersionNumber && <StatusPill tone="info">v{s.activeVersionNumber}</StatusPill>}
                    </div>
                    <div className="muted tabular" style={{ fontSize: 12.5, marginTop: 3 }}>
                      Exam date: {s.examDate} · {s.candidateCount} candidates · {s.roomsReady} rooms available
                    </div>
                  </div>
                  <div className="sf-row">
                    {user?.role !== 'VIEWER_AUDITOR' && (
                      <>
                        <Button size="sm" onClick={() => navigate(`/sessions/${s.sessionId}/allocation-results`)}>Allocation</Button>
                        <Button size="sm" onClick={() => navigate(`/sessions/${s.sessionId}/roster`)}>Roster</Button>
                      </>
                    )}
                    <Button size="sm" variant="primary" onClick={() => navigate(`/sessions/${s.sessionId}/publish`)}>
                      {s.activeVersionNumber ? 'View versions' : 'Publish'}
                    </Button>
                  </div>
                </div>
                <div className="sf-row" style={{ gap: 16, fontSize: 12.5 }}>
                  <span>Allocation: <StatusPill tone={stepTone(s.allocation.state)}>{s.allocation.state}</StatusPill></span>
                  <span>Roster: <StatusPill tone={stepTone(s.roster.state)}>{s.roster.state}</StatusPill></span>
                  <span>Publish: <StatusPill tone={stepTone(s.publish)}>{s.publish}</StatusPill></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
