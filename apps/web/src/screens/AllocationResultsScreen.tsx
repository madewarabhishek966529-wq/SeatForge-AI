import React, { useEffect, useMemo, useState } from 'react';
import type { AllocationRun, Assignment, SeatMap as SeatMapDto, SeatState, Warning } from '@seatforge/shared-types';
import { ApiError, apiRequest, newIdempotencyKey } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { formatSeatCode, SeatMap, seatKey, type SeatMapCellData } from '../components/SeatMap';
import { IconCheckCircle, IconCopy, IconPlay, IconXCircle } from '../components/Icons';
import { Banner, Button, EmptyState, PageHeader, SessionStepper, StatCard, StatusPill, Tabs, useToast } from '../components/UI';

export default function AllocationResultsScreen({ sessionId }: { sessionId: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const isCoord = user?.role === 'EXAM_COORDINATOR';

  const [run, setRun] = useState<AllocationRun | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'rooms' | 'candidates' | 'warnings'>('overview');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [roomSeatMap, setRoomSeatMap] = useState<SeatMapDto | null>(null);
  const [selectedSeatKeys, setSelectedSeatKeys] = useState<Set<string>>(new Set());
  const [highlightKeys, setHighlightKeys] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [rerunning, setRerunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLatest = async () => {
    setLoading(true);
    try {
      const list = await apiRequest<{ items: AllocationRun[] }>(`/sessions/${sessionId}/allocation-runs?pageSize=1`);
      const latest = list.items[0] ?? null;
      setRun(latest);
      if (latest && latest.status === 'SUCCEEDED') {
        const [aRes, wRes] = await Promise.all([
          apiRequest<{ items: Assignment[] }>(`/sessions/${sessionId}/allocation-runs/${latest.id}/assignments?pageSize=500`),
          apiRequest<{ items: Warning[] }>(`/sessions/${sessionId}/allocation-runs/${latest.id}/warnings?pageSize=100`),
        ]);
        setAssignments(aRes.items);
        setWarnings(wRes.items);
        if (aRes.items[0] && !selectedRoomId) setSelectedRoomId(aRes.items[0].roomId);
      } else {
        setAssignments([]);
        setWarnings([]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load allocation results');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLatest();
  }, [sessionId]);

  useEffect(() => {
    if (!selectedRoomId) return;
    apiRequest<SeatMapDto>(`/rooms/${selectedRoomId}/seat-map`)
      .then(setRoomSeatMap)
      .catch(() => {});
  }, [selectedRoomId]);

  const handleRerun = async () => {
    setRerunning(true);
    try {
      await apiRequest(`/sessions/${sessionId}/allocation-runs`, {
        method: 'POST',
        idempotencyKey: newIdempotencyKey(),
        body: {},
      });
      pushToast('Allocation re-run complete');
      await loadLatest();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Allocation failed', 'danger');
    } finally {
      setRerunning(false);
    }
  };

  const roomsUsed = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const a of assignments) {
      const cur = map.get(a.roomId) ?? { id: a.roomId, name: a.roomName, count: 0 };
      cur.count++;
      map.set(a.roomId, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [assignments]);

  const roomCells: SeatMapCellData[] = useMemo(() => {
    if (!roomSeatMap) return [];
    const ovMap = new Map(roomSeatMap.seats.map((s) => [seatKey(s.row, s.column), s.state]));
    const occMap = new Map<string, Assignment>();
    for (const a of assignments) {
      if (a.roomId === roomSeatMap.roomId) occMap.set(seatKey(a.row, a.column), a);
    }
    const list: SeatMapCellData[] = [];
    for (let r = 0; r < roomSeatMap.rows; r++) {
      for (let c = 0; c < roomSeatMap.columns; c++) {
        const k = seatKey(r, c);
        const occ = occMap.get(k);
        list.push({
          row: r,
          column: c,
          state: ovMap.get(k) ?? ('USABLE' as SeatState),
          occupant: occ
            ? { candidateId: occ.candidateId, fullName: occ.candidateName, subjectCode: occ.subjectCode }
            : null,
        });
      }
    }
    return list;
  }, [roomSeatMap, assignments]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter(
      (a) =>
        a.candidateId.toLowerCase().includes(q) ||
        a.candidateName.toLowerCase().includes(q) ||
        a.subjectCode.toLowerCase().includes(q) ||
        a.roomName.toLowerCase().includes(q)
    );
  }, [assignments, search]);

  if (loading) return <div className="muted">Loading allocation results…</div>;

  return (
    <div className="sf-stack">
      <SessionStepper sessionId={sessionId} activeStep="results" onNavigate={navigate} />
      <PageHeader
        title="Allocation Preview & Results"
        description="Deterministic seating assignments verified by the independent constraint validator."
        actions={
          <>
            {isCoord && (
              <Button icon={<IconPlay size={14} />} loading={rerunning} onClick={handleRerun}>
                Re-run allocation
              </Button>
            )}
            <Button variant="primary" disabled={!run || run.status !== 'SUCCEEDED'} onClick={() => navigate(`/sessions/${sessionId}/roster`)}>
              Continue to roster
            </Button>
          </>
        }
      />

      {error && <Banner tone="danger" title="Error">{error}</Banner>}

      {!run ? (
        <EmptyState
          title="No allocation has been run yet"
          description="Configure room eligibility and separation rules, then run the deterministic allocation engine."
          action={<Button variant="primary" onClick={() => navigate(`/sessions/${sessionId}/allocation-config`)}>Configure & run</Button>}
        />
      ) : run.status === 'INFEASIBLE' ? (
        <div className="sf-stack">
          <Banner tone="danger" title="No valid plan exists under the hard constraints">
            SeatForge did not create a partial or approximate plan. {run.infeasibility?.explanation}
          </Banner>
          <div className="sf-card sf-stack">
            <h2 className="sf-card-title">Infeasibility Diagnostics</h2>
            <div className="sf-row">
              {run.infeasibility?.causes.map((c) => <StatusPill key={c} tone="danger">{c}</StatusPill>)}
              <span className="muted mono">Snapshot: {run.snapshotHash?.slice(0, 16)}… · Engine {run.engineVersion}</span>
            </div>
            <ul>
              {run.infeasibility?.suggestions.map((sug, i) => <li key={i}>{sug}</li>)}
            </ul>
            <div className="sf-row">
              <Button onClick={() => navigate(`/sessions/${sessionId}/allocation-config`)}>Edit configuration</Button>
              <Button onClick={() => navigate('/rooms')}>Review rooms</Button>
              <Button onClick={() => navigate(`/sessions/${sessionId}/candidates`)}>Review candidates</Button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {run.stale && (
            <Banner tone="warning" title="Allocation run is stale">
              Candidates, rooms, or configuration changed after this run. Re-run allocation before publishing.
            </Banner>
          )}

          <div className="sf-card sf-between" style={{ padding: '12px 16px' }}>
            <div className="sf-row">
              <StatusPill
                tone={run.validation?.result === 'PASS' ? 'success' : 'danger'}
                icon={run.validation?.result === 'PASS' ? <IconCheckCircle size={13} /> : <IconXCircle size={13} />}
              >
                Validator: {run.validation?.result ?? 'PENDING'}
              </StatusPill>
              <span className="mono muted">Engine v{run.engineVersion}</span>
              <span className="mono muted">Hash {run.snapshotHash?.slice(0, 12)}…</span>
              <span className="muted tabular">{run.durationMs ?? 0}ms</span>
            </div>
            <Button
              size="sm"
              variant="ghost"
              icon={<IconCopy size={14} />}
              onClick={() => {
                navigator.clipboard?.writeText(`${run.engineVersion}:${run.snapshotHash}:${run.outputHash}`);
                pushToast('Determinism fingerprint copied');
              }}
            >
              Copy fingerprint
            </Button>
          </div>

          <Tabs
            value={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'overview', label: 'Overview' },
              { id: 'rooms', label: 'By Room (Seat Map)', badge: roomsUsed.length },
              { id: 'candidates', label: 'By Candidate', badge: assignments.length },
              { id: 'warnings', label: 'Warnings', badge: warnings.length },
            ]}
          />

          {activeTab === 'overview' && (
            <div className="sf-stack">
              <div className="sf-grid-4">
                <StatCard label="Candidates Seated" value={`${run.assignedCount} / ${run.assignedCount + run.unassignedCount}`} />
                <StatCard label="Quality Score" value={`${run.scores?.total ?? 0}/1000`} meta="Weighted soft objectives" />
                <StatCard label="Active Rooms" value={roomsUsed.length} />
                <StatCard label="Soft Warnings" value={warnings.length} meta="Zero hard violations" />
              </div>

              <div className="sf-card sf-stack">
                <h2 className="sf-card-title">Room Distribution</h2>
                <div className="sf-grid-3">
                  {roomsUsed.map((rm) => (
                    <div key={rm.id} className="sf-between" style={{ padding: 12, background: 'var(--sf-bg-subtle)', borderRadius: 8 }}>
                      <div>
                        <strong>{rm.name}</strong>
                        <div className="muted tabular" style={{ fontSize: 12 }}>{rm.count} candidate(s)</div>
                      </div>
                      <Button size="sm" onClick={() => { setSelectedRoomId(rm.id); setActiveTab('rooms'); }}>Open map</Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'rooms' && (
            <div className="sf-stack">
              <div className="sf-row">
                {roomsUsed.map((rm) => (
                  <Button
                    key={rm.id}
                    size="sm"
                    variant={selectedRoomId === rm.id ? 'primary' : 'secondary'}
                    onClick={() => { setSelectedRoomId(rm.id); setHighlightKeys(new Set()); }}
                  >
                    {rm.name} ({rm.count})
                  </Button>
                ))}
              </div>
              {roomSeatMap && (
                <div className="sf-card">
                  <SeatMap
                    roomName={roomsUsed.find((r) => r.id === selectedRoomId)?.name || 'Room'}
                    rows={roomSeatMap.rows}
                    columns={roomSeatMap.columns}
                    cells={roomCells}
                    mode="assign"
                    selectedKeys={selectedSeatKeys}
                    highlightKeys={highlightKeys}
                    onSelectChange={setSelectedSeatKeys}
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === 'candidates' && (
            <div className="sf-stack">
              <input
                className="sf-input"
                style={{ maxWidth: 300 }}
                placeholder="Search candidate ID, name, subject, or room…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="sf-table-wrap">
                <table className="sf-table">
                  <thead><tr><th>Candidate ID</th><th>Full Name</th><th>Subject</th><th>Room</th><th>Seat</th><th>Accessible</th></tr></thead>
                  <tbody>
                    {filteredAssignments.slice(0, 200).map((a) => (
                      <tr key={a.candidateId}>
                        <td className="mono">{a.candidateId}</td>
                        <td>{a.candidateName}</td>
                        <td className="mono">{a.subjectCode}</td>
                        <td>{a.roomName}</td>
                        <td className="mono">{formatSeatCode(a.row, a.column)}</td>
                        <td>{a.accessibleSeat ? 'Yes' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'warnings' && (
            <div className="sf-stack">
              {warnings.length === 0 ? (
                <Banner tone="success" title="No soft-constraint warnings">All soft objectives were satisfied cleanly.</Banner>
              ) : (
                warnings.map((w, i) => (
                  <div key={i} className="sf-card sf-between">
                    <div>
                      <div className="sf-row">
                        <StatusPill tone={w.severity === 'HIGH' ? 'danger' : w.severity === 'WARN' ? 'warning' : 'info'}>{w.severity}</StatusPill>
                        <strong>{w.type.replace(/_/g, ' ')}</strong>
                      </div>
                      <p className="muted" style={{ margin: '6px 0 0' }}>{w.message}</p>
                    </div>
                    {w.candidateIds.length > 0 && (
                      <Button
                        size="sm"
                        onClick={() => {
                          const first = assignments.find((a) => a.candidateId === w.candidateIds[0]);
                          if (!first) return;
                          setSelectedRoomId(first.roomId);
                          const keys = new Set(
                            assignments
                              .filter((a) => a.roomId === first.roomId && w.candidateIds.includes(a.candidateId))
                              .map((a) => seatKey(a.row, a.column))
                          );
                          setHighlightKeys(keys);
                          setActiveTab('rooms');
                        }}
                      >
                        Show on map
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
