import React, { useEffect, useState } from 'react';
import type { AllocationRun, InvigilatorSummary, RosterRun } from '@seatforge/shared-types';
import { ApiError, apiRequest, newIdempotencyKey } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { IconPlay, IconPlus, IconTrash } from '../components/Icons';
import { Banner, Button, EmptyState, PageHeader, SessionStepper, StatusPill, useToast, WorkloadBar } from '../components/UI';

export default function RosterScreen({ sessionId }: { sessionId: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const isCoord = user?.role === 'EXAM_COORDINATOR';

  const [allocRun, setAllocRun] = useState<AllocationRun | null>(null);
  const [roster, setRoster] = useState<RosterRun | null>(null);
  const [invigilators, setInvigilators] = useState<InvigilatorSummary[]>([]);
  const [addInvId, setAddInvId] = useState('');
  const [addRoomId, setAddRoomId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [aRes, rRes, iRes] = await Promise.all([
        apiRequest<{ items: AllocationRun[] }>(`/sessions/${sessionId}/allocation-runs?pageSize=5`),
        apiRequest<{ items: RosterRun[] }>(`/sessions/${sessionId}/roster-runs?pageSize=1`),
        apiRequest<{ items: InvigilatorSummary[] }>('/invigilators'),
      ]);
      const okAlloc = aRes.items.find((x) => x.status === 'SUCCEEDED') ?? null;
      setAllocRun(okAlloc);
      setRoster(rRes.items[0] ?? null);
      setInvigilators(iRes.items);
      if (iRes.items[0] && !addInvId) setAddInvId(iRes.items[0].id);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load roster');
    }
  };

  useEffect(() => {
    load();
  }, [sessionId]);

  const handleGenerate = async () => {
    if (!allocRun) return;
    setBusy(true);
    setError(null);
    try {
      const created = await apiRequest<RosterRun>(`/sessions/${sessionId}/roster-runs`, {
        method: 'POST',
        idempotencyKey: newIdempotencyKey(),
        body: { allocationRunId: allocRun.id },
      });
      setRoster(created);
      pushToast('Invigilator roster generated');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Roster generation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDuty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roster || !addInvId || !addRoomId) return;
    try {
      const updated = await apiRequest<RosterRun>(`/sessions/${sessionId}/roster-runs/${roster.id}/duties`, {
        method: 'POST',
        body: { invigilatorId: addInvId, roomId: addRoomId },
      });
      setRoster(updated);
      pushToast('Manual duty assigned');
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Conflict adding duty', 'danger');
    }
  };

  const handleRemoveDuty = async (dutyId: string) => {
    if (!roster) return;
    try {
      const updated = await apiRequest<RosterRun>(`/sessions/${sessionId}/roster-runs/${roster.id}/duties/${dutyId}`, {
        method: 'DELETE',
      });
      setRoster(updated);
      pushToast('Duty removed');
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Remove failed', 'danger');
    }
  };

  const uniqueRooms = roster
    ? Array.from(new Map(roster.duties.map((d) => [d.roomId, d.roomName])).entries()).map(([id, name]) => ({ id, name }))
    : [];
  const shortfallRooms = roster?.shortfalls.map((s) => ({ id: s.roomId, name: s.roomName })) ?? [];
  const allRooms = [...uniqueRooms, ...shortfallRooms.filter((sr) => !uniqueRooms.some((u) => u.id === sr.id))];

  return (
    <div className="sf-stack">
      <SessionStepper sessionId={sessionId} activeStep="roster" onNavigate={navigate} />
      <PageHeader
        title="Invigilator Roster"
        description="Conflict-aware room staffing balanced fairly across available invigilators."
        actions={
          <>
            {isCoord && (
              <Button variant="primary" icon={<IconPlay size={14} />} loading={busy} disabled={!allocRun} onClick={handleGenerate}>
                Generate roster
              </Button>
            )}
            <Button disabled={!roster} onClick={() => navigate(`/sessions/${sessionId}/publish`)}>Continue to publish</Button>
          </>
        }
      />

      {error && <Banner tone="danger" title="Roster error">{error}</Banner>}
      {!allocRun && (
        <Banner tone="warning" title="Allocation required">
          Run a feasible seating allocation before generating the invigilator roster.
        </Banner>
      )}

      {!roster ? (
        <EmptyState
          title="No roster generated yet"
          description="Click Generate roster to assign available, non-overlapping invigilators to every occupied exam room."
        />
      ) : (
        <div className="sf-stack">
          {roster.stale && (
            <Banner tone="warning" title="Roster is stale">
              Availability or allocation changed after this roster ran. Regenerate before publishing.
            </Banner>
          )}
          {roster.shortfalls.length > 0 && (
            <Banner tone="danger" title={`Staffing shortfall in ${roster.shortfalls.length} room(s)`}>
              {roster.shortfalls.map((s) => `${s.roomName}: ${s.assigned}/${s.required} assigned`).join(' · ')}
            </Banner>
          )}

          <div className="sf-grid-2">
            <div className="sf-card sf-stack">
              <div className="sf-between">
                <h2 className="sf-card-title">Assigned Room Duties</h2>
                <StatusPill tone={roster.status === 'SUCCEEDED' ? 'success' : 'danger'}>{roster.status}</StatusPill>
              </div>
              <div className="sf-table-wrap">
                <table className="sf-table">
                  <thead><tr><th>Room</th><th>Invigilator</th><th>Type</th>{isCoord && <th />}</tr></thead>
                  <tbody>
                    {roster.duties.map((d) => (
                      <tr key={d.id}>
                        <td><strong>{d.roomName}</strong></td>
                        <td>{d.invigilatorName}</td>
                        <td><StatusPill tone={d.manual ? 'warning' : 'neutral'}>{d.manual ? 'Manual' : 'Auto'}</StatusPill></td>
                        {isCoord && (
                          <td style={{ textAlign: 'right' }}>
                            <Button size="sm" variant="ghost" aria-label="Remove duty" onClick={() => handleRemoveDuty(d.id)}>
                              <IconTrash size={14} />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {isCoord && allRooms.length > 0 && (
                <form onSubmit={handleAddDuty} className="sf-row" style={{ gap: 8 }}>
                  <select className="sf-select" style={{ flex: 1 }} value={addRoomId} onChange={(e) => setAddRoomId(e.target.value)}>
                    <option value="">Select room…</option>
                    {allRooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <select className="sf-select" style={{ flex: 1 }} value={addInvId} onChange={(e) => setAddInvId(e.target.value)}>
                    {invigilators.map((i) => <option key={i.id} value={i.id}>{i.fullName}</option>)}
                  </select>
                  <Button type="submit" size="sm" icon={<IconPlus />}>Assign</Button>
                </form>
              )}
            </div>

            <div className="sf-card sf-stack">
              <h2 className="sf-card-title">Workload Fairness (Spread: {roster.stats?.spread ?? 0})</h2>
              {roster.stats?.dutyCounts.map((dc) => (
                <WorkloadBar key={dc.invigilatorId} label={dc.invigilatorName} value={dc.duties} max={2} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
