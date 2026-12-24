import React, { useEffect, useState } from 'react';
import type { AllocationRun, DraftInfo, PlanVersion, RoomPlan, RosterRun } from '@seatforge/shared-types';
import { ApiError, apiRequest, newIdempotencyKey } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { SeatMap, seatKey, type SeatMapCellData } from '../components/SeatMap';
import { IconCheckCircle, IconLock, IconSend, IconXCircle } from '../components/Icons';
import { Banner, Button, ConfirmDialog, PageHeader, SessionStepper, StatusPill, useToast } from '../components/UI';

export default function PublishScreen({ sessionId }: { sessionId: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const isCoord = user?.role === 'EXAM_COORDINATOR';

  const [versions, setVersions] = useState<PlanVersion[]>([]);
  const [allocRun, setAllocRun] = useState<AllocationRun | null>(null);
  const [rosterRun, setRosterRun] = useState<RosterRun | null>(null);
  const [draft, setDraft] = useState<DraftInfo | null>(null);
  const [notes, setNotes] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRoomPlan, setSelectedRoomPlan] = useState<RoomPlan | null>(null);

  const load = async () => {
    try {
      const vRes = await apiRequest<{ items: PlanVersion[] }>(`/sessions/${sessionId}/versions`);
      setVersions(vRes.items);
      if (user?.role !== 'VIEWER_AUDITOR') {
        const [aRes, rRes, dRes] = await Promise.all([
          apiRequest<{ items: AllocationRun[] }>(`/sessions/${sessionId}/allocation-runs?pageSize=1`),
          apiRequest<{ items: RosterRun[] }>(`/sessions/${sessionId}/roster-runs?pageSize=1`),
          apiRequest<DraftInfo | null>(`/sessions/${sessionId}/drafts`),
        ]);
        setAllocRun(aRes.items[0] ?? null);
        setRosterRun(rRes.items[0] ?? null);
        setDraft(dRes);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load version history');
    }
  };

  useEffect(() => {
    load();
  }, [sessionId]);

  const gates = [
    { label: 'Feasible allocation run exists', ok: Boolean(allocRun && allocRun.status === 'SUCCEEDED') },
    { label: 'Independent validator passed', ok: Boolean(allocRun?.validation?.result === 'PASS') },
    { label: 'Allocation snapshot is fresh (not stale)', ok: Boolean(allocRun && !allocRun.stale) },
    { label: 'Invigilator roster generated with zero shortfalls', ok: Boolean(rosterRun && rosterRun.status === 'SUCCEEDED' && rosterRun.shortfalls.length === 0) },
    { label: 'Roster is fresh (not stale)', ok: Boolean(rosterRun && !rosterRun.stale) },
  ];
  const allGatesPass = gates.every((g) => g.ok);

  const handlePublish = async () => {
    if (!allocRun || !rosterRun) return;
    setBusy(true);
    setError(null);
    try {
      const created = await apiRequest<PlanVersion>(`/sessions/${sessionId}/versions`, {
        method: 'POST',
        idempotencyKey: newIdempotencyKey(),
        body: { allocationRunId: allocRun.id, rosterRunId: rosterRun.id, notes: notes || undefined },
      });
      pushToast(`Published immutable version v${created.versionNumber}`);
      setConfirmOpen(false);
      setNotes('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Publish failed');
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleStartDraft = async () => {
    try {
      await apiRequest(`/sessions/${sessionId}/drafts`, { method: 'POST' });
      pushToast('New draft version opened');
      await load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Could not open draft', 'danger');
    }
  };

  const handleDiscardDraft = async () => {
    try {
      await apiRequest(`/sessions/${sessionId}/drafts`, { method: 'DELETE' });
      pushToast('Draft discarded');
      await load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Could not discard draft', 'danger');
    }
  };

  const activeVersion = versions.find((v) => v.status === 'ACTIVE');

  return (
    <div className="sf-stack">
      {user?.role !== 'VIEWER_AUDITOR' && <SessionStepper sessionId={sessionId} activeStep="publish" onNavigate={navigate} />}
      <PageHeader
        title="Publish & Version History"
        description="Published versions are immutable database snapshots protected by triggers and cryptographic hashes."
        actions={
          <div className="sf-row">
            {activeVersion && <Button onClick={() => navigate(`/sessions/${sessionId}/exports`)}>Open Export Center</Button>}
            {isCoord && activeVersion && !draft && (
              <Button onClick={handleStartDraft}>Start draft v{activeVersion.versionNumber + 1}</Button>
            )}
            {isCoord && draft && (
              <Button variant="danger" onClick={handleDiscardDraft}>Discard draft v{draft.draftNumber}</Button>
            )}
          </div>
        }
      />

      {error && <Banner tone="danger" title="Publish error">{error}</Banner>}
      {draft && (
        <Banner tone="info" title={`Draft v${draft.draftNumber} is open`}>
          Working edits are unlocked while v{draft.basedOnVersionNumber} remains authoritative for readers.
        </Banner>
      )}

      {isCoord && (
        <div className="sf-card sf-stack">
          <div className="sf-between">
            <h2 className="sf-card-title">Publish Readiness Gate</h2>
            <Button variant="primary" icon={<IconSend size={14} />} disabled={!allGatesPass} onClick={() => setConfirmOpen(true)}>
              Publish immutable version
            </Button>
          </div>
          <div className="sf-stack" style={{ gap: 8 }}>
            {gates.map((g) => (
              <div key={g.label} className="sf-row" style={{ fontSize: 13.5 }}>
                {g.ok ? (
                  <span style={{ color: 'var(--sf-success-fg)' }}><IconCheckCircle size={16} /></span>
                ) : (
                  <span style={{ color: 'var(--sf-danger-fg)' }}><IconXCircle size={16} /></span>
                )}
                <span>{g.label}</span>
              </div>
            ))}
          </div>
          <input
            className="sf-input"
            placeholder="Optional release note (e.g., Final seating approved by Dean)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      )}

      <div className="sf-card sf-stack">
        <h2 className="sf-card-title">Published Versions ({versions.length})</h2>
        {versions.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No immutable versions published yet.</p>
        ) : (
          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead><tr><th>Version</th><th>Status</th><th>Published</th><th>Candidates / Rooms</th><th>Plan Hash</th><th /></tr></thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v.versionNumber}>
                    <td><strong>v{v.versionNumber}</strong></td>
                    <td><StatusPill tone={v.status === 'ACTIVE' ? 'success' : 'neutral'} icon={<IconLock size={11} />}>{v.status}</StatusPill></td>
                    <td className="tabular">{v.publishedAt.slice(0, 16).replace('T', ' ')} UTC<div className="muted" style={{ fontSize: 12 }}>by {v.publishedBy.fullName}</div></td>
                    <td className="tabular">{v.candidateCount} candidates · {v.roomCount} rooms</td>
                    <td className="mono">{v.planHash.slice(0, 16)}…</td>
                    <td style={{ textAlign: 'right' }}>
                      <Button size="sm" onClick={() => navigate(`/sessions/${sessionId}/exports`)}>Exports</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedRoomPlan && (
        <div className="sf-card">
          <SeatMap
            roomName={selectedRoomPlan.roomName}
            rows={selectedRoomPlan.rows}
            columns={selectedRoomPlan.columns}
            cells={selectedRoomPlan.seats.map((s): SeatMapCellData => ({
              row: s.row,
              column: s.column,
              state: s.state,
              occupant: s.occupant,
            }))}
            mode="view"
            selectedKeys={new Set([seatKey(0, 0)])}
            onSelectChange={() => {}}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Publish immutable plan version?"
        body="Once published, this version cannot be modified or deleted. Future edits require opening a new draft version."
        confirmLabel="Publish now"
        loading={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handlePublish}
      />
    </div>
  );
}
