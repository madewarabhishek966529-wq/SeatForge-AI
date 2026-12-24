import React, { useEffect, useState } from 'react';
import type { AllocationConfig, Room, RuleSeverity, SeparationRule, SoftWeights, Subject } from '@seatforge/shared-types';
import { ApiError, apiRequest, newIdempotencyKey } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { IconLock, IconPlay } from '../components/Icons';
import { Banner, Button, PageHeader, SessionStepper, StatusPill, useToast } from '../components/UI';

export default function AllocationConfigScreen({ sessionId }: { sessionId: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const isCoord = user?.role === 'EXAM_COORDINATOR';

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [subjectRooms, setSubjectRooms] = useState<Map<string, Set<string>>>(new Map());
  const [rules, setRules] = useState<SeparationRule[]>([]);
  const [weights, setWeights] = useState<SoftWeights>({
    spreadGroup: 70,
    spreadSubject: 45,
    balanceOccupancy: 60,
    minimiseUnusedCapacity: 25,
    accessiblePreference: 90,
    invigilatorBalance: 60,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<{ items: Subject[] }>(`/sessions/${sessionId}/subjects`),
      apiRequest<{ items: Room[] }>('/rooms?pageSize=100'),
      apiRequest<AllocationConfig>(`/sessions/${sessionId}/allocation-config`),
    ])
      .then(([subRes, rmRes, cfg]) => {
        setSubjects(subRes.items);
        setRooms(rmRes.items);
        const map = new Map<string, Set<string>>();
        for (const sr of cfg.subjectRooms) map.set(sr.subjectId, new Set(sr.roomIds));
        setSubjectRooms(map);
        setRules(cfg.rules);
        setWeights(cfg.weights);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load configuration'));
  }, [sessionId]);

  const toggleRoom = (subjectId: string, roomId: string) => {
    const next = new Map(subjectRooms);
    const set = new Set(next.get(subjectId) ?? []);
    if (set.has(roomId)) set.delete(roomId);
    else set.add(roomId);
    next.set(subjectId, set);
    setSubjectRooms(next);
  };

  const payload = () => ({
    subjectRooms: Array.from(subjectRooms.entries()).map(([subjectId, ids]) => ({ subjectId, roomIds: Array.from(ids) })),
    rules,
    weights,
  });

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await apiRequest(`/sessions/${sessionId}/allocation-config`, { method: 'PUT', body: payload() });
      pushToast('Allocation configuration saved');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    try {
      await apiRequest(`/sessions/${sessionId}/allocation-config`, { method: 'PUT', body: payload() });
      await apiRequest(`/sessions/${sessionId}/allocation-runs`, {
        method: 'POST',
        idempotencyKey: newIdempotencyKey(),
        body: {},
      });
      pushToast('Deterministic allocation complete');
      navigate(`/sessions/${sessionId}/allocation-results`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Allocation failed');
    } finally {
      setRunning(false);
    }
  };

  const weightFields: Array<{ key: keyof SoftWeights; label: string }> = [
    { key: 'spreadGroup', label: 'Spread same candidate group' },
    { key: 'spreadSubject', label: 'Spread same subject' },
    { key: 'balanceOccupancy', label: 'Balance room occupancy' },
    { key: 'minimiseUnusedCapacity', label: 'Minimise unused room capacity' },
    { key: 'accessiblePreference', label: 'Prioritize accessible seats' },
    { key: 'invigilatorBalance', label: 'Balance invigilator workload' },
  ];

  return (
    <div className="sf-stack">
      <SessionStepper sessionId={sessionId} activeStep="config" onNavigate={navigate} />
      <PageHeader
        title="Allocation Configuration"
        description="Define room eligibility, separation rules, and soft optimization weights."
        actions={
          isCoord ? (
            <>
              <Button loading={saving} onClick={handleSave}>Save config</Button>
              <Button variant="primary" icon={<IconPlay size={14} />} loading={running} onClick={handleRun}>
                Run deterministic allocation
              </Button>
            </>
          ) : undefined
        }
      />

      {error && <Banner tone="danger" title="Configuration error">{error}</Banner>}

      <div className="sf-card sf-stack">
        <h2 className="sf-card-title">Subject → Eligible Rooms</h2>
        <div className="sf-table-wrap">
          <table className="sf-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Candidates</th>
                {rooms.map((r) => (
                  <th key={r.id}>{r.name} <div className="muted" style={{ fontWeight: 400 }}>{r.usableSeats} seats</div></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {subjects.map((sub) => (
                <tr key={sub.id}>
                  <td><strong className="mono">{sub.code}</strong><div className="muted" style={{ fontSize: 12 }}>{sub.name}</div></td>
                  <td className="tabular">{sub.candidateCount}</td>
                  {rooms.map((r) => (
                    <td key={r.id}>
                      <input
                        type="checkbox"
                        disabled={!isCoord}
                        checked={subjectRooms.get(sub.id)?.has(r.id) ?? false}
                        onChange={() => toggleRoom(sub.id, r.id)}
                        aria-label={`Allow ${sub.code} in ${r.name}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sf-grid-2">
        <div className="sf-card sf-stack">
          <div className="sf-between">
            <h2 className="sf-card-title">Separation Rules</h2>
            <StatusPill tone="danger" icon={<IconLock size={12} />}>Hard rules never relax</StatusPill>
          </div>
          {rules.map((rule, idx) => (
            <div key={rule.id || idx} className="sf-between" style={{ padding: '10px 12px', background: 'var(--sf-bg-subtle)', borderRadius: 8 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{rule.type.replace(/_/g, ' ')}</div>
                <div className="muted" style={{ fontSize: 12 }}>Manhattan separation radius</div>
              </div>
              <div className="sf-row" style={{ gap: 8 }}>
                <select
                  className="sf-select"
                  style={{ width: 92, height: 30 }}
                  disabled={!isCoord}
                  value={rule.severity}
                  onChange={(e) => {
                    const next = [...rules];
                    next[idx] = { ...rule, severity: e.target.value as RuleSeverity };
                    setRules(next);
                  }}
                >
                  <option value="HARD">HARD</option>
                  <option value="SOFT">SOFT</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={5}
                  disabled={!isCoord}
                  className="sf-input tabular"
                  style={{ width: 60, height: 30 }}
                  value={rule.radius}
                  onChange={(e) => {
                    const next = [...rules];
                    next[idx] = { ...rule, radius: Number(e.target.value) };
                    setRules(next);
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="sf-card sf-stack">
          <h2 className="sf-card-title">Soft Objective Weights (0–100)</h2>
          {weightFields.map((wf) => (
            <div key={wf.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div className="sf-between" style={{ fontSize: 13 }}>
                <span>{wf.label}</span>
                <span className="mono">{weights[wf.key]}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                disabled={!isCoord}
                value={weights[wf.key]}
                onChange={(e) => setWeights((prev) => ({ ...prev, [wf.key]: Number(e.target.value) }))}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
