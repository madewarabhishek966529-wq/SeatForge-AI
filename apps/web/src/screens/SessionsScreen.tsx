import React, { useEffect, useState } from 'react';
import type { ExamSession, Subject } from '@seatforge/shared-types';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { IconPlus, IconTrash } from '../components/Icons';
import { Banner, Button, Drawer, FormField, PageHeader, StatusPill, useToast } from '../components/UI';

export default function SessionsScreen() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const canWrite = user?.role === 'ADMINISTRATOR' || user?.role === 'EXAM_COORDINATOR';

  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState('2026-12-30');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('12:00');
  const [busy, setBusy] = useState(false);

  // Subjects drawer
  const [selectedSession, setSelectedSession] = useState<ExamSession | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjCode, setSubjCode] = useState('');
  const [subjName, setSubjName] = useState('');
  const [subjDur, setSubjDur] = useState(180);

  const load = () => {
    apiRequest<{ items: ExamSession[] }>('/sessions?pageSize=100')
      .then((r) => setSessions(r.items))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load sessions'));
  };

  useEffect(load, []);

  const openSubjects = async (s: ExamSession) => {
    setSelectedSession(s);
    const res = await apiRequest<{ items: Subject[] }>(`/sessions/${s.id}/subjects`);
    setSubjects(res.items);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/sessions', {
        method: 'POST',
        body: {
          name,
          startsAt: `${date}T${startTime}:00Z`,
          endsAt: `${date}T${endTime}:00Z`,
        },
      });
      pushToast('Exam session created');
      setCreateOpen(false);
      setName('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create session');
    } finally {
      setBusy(false);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession) return;
    try {
      await apiRequest(`/sessions/${selectedSession.id}/subjects`, {
        method: 'POST',
        body: { code: subjCode, name: subjName, durationMinutes: subjDur },
      });
      pushToast(`Subject ${subjCode.toUpperCase()} added`);
      setSubjCode('');
      setSubjName('');
      const res = await apiRequest<{ items: Subject[] }>(`/sessions/${selectedSession.id}/subjects`);
      setSubjects(res.items);
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Failed to add subject', 'danger');
    }
  };

  const handleDeleteSubject = async (subjectId: string) => {
    if (!selectedSession) return;
    try {
      await apiRequest(`/sessions/${selectedSession.id}/subjects/${subjectId}`, { method: 'DELETE' });
      setSubjects((prev) => prev.filter((x) => x.id !== subjectId));
      pushToast('Subject removed');
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Cannot delete subject', 'danger');
    }
  };

  const handleArchive = async (s: ExamSession) => {
    if (!window.confirm(`Archive "${s.name}"? Archived sessions are read-only.`)) return;
    try {
      await apiRequest(`/sessions/${s.id}/archive`, { method: 'POST' });
      pushToast('Session archived');
      load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Archive failed', 'danger');
    }
  };

  return (
    <div className="sf-stack">
      <PageHeader
        title="Exam Sessions"
        description="Manage examination time slots, subjects, and lifecycle states."
        actions={
          canWrite ? (
            <Button variant="primary" icon={<IconPlus />} onClick={() => setCreateOpen(true)}>
              Create session
            </Button>
          ) : undefined
        }
      />

      {error && <Banner tone="danger" title="Error">{error}</Banner>}

      <div className="sf-table-wrap">
        <table className="sf-table">
          <thead>
            <tr>
              <th>Session</th>
              <th>Date & Time (UTC)</th>
              <th>Status</th>
              <th>Candidates</th>
              <th>Published</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.name}</strong></td>
                <td className="tabular">{s.examDate} · {s.startsAt.slice(11, 16)}–{s.endsAt.slice(11, 16)}</td>
                <td><StatusPill tone={s.status === 'PUBLISHED' ? 'success' : s.status === 'ALLOCATED' ? 'info' : 'neutral'}>{s.status}</StatusPill></td>
                <td className="tabular">{s.candidateCount}</td>
                <td>{s.activeVersionNumber ? <StatusPill tone="success">v{s.activeVersionNumber}</StatusPill> : <span className="muted">—</span>}</td>
                <td style={{ textAlign: 'right' }}>
                  <div className="sf-row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                    <Button size="sm" onClick={() => openSubjects(s)}>Subjects</Button>
                    {canWrite && (
                      <Button size="sm" onClick={() => navigate(`/sessions/${s.id}/allocation-config`)}>Configure</Button>
                    )}
                    <Button size="sm" onClick={() => navigate(`/sessions/${s.id}/publish`)}>Versions</Button>
                    {canWrite && s.status !== 'ARCHIVED' && (
                      <Button size="sm" variant="ghost" onClick={() => handleArchive(s)}>Archive</Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer open={createOpen} title="Create exam session" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="sf-stack">
          <FormField label="Session name" htmlFor="sess-name" required>
            <input id="sess-name" className="sf-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Spring Finals — Session B" />
          </FormField>
          <FormField label="Exam date" htmlFor="sess-date" required>
            <input id="sess-date" type="date" className="sf-input" required value={date} onChange={(e) => setDate(e.target.value)} />
          </FormField>
          <div className="sf-grid-2">
            <FormField label="Start (UTC)" htmlFor="sess-start" required>
              <input id="sess-start" type="time" className="sf-input" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </FormField>
            <FormField label="End (UTC)" htmlFor="sess-end" required>
              <input id="sess-end" type="time" className="sf-input" required value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </FormField>
          </div>
          <Button type="submit" variant="primary" loading={busy}>Create session</Button>
        </form>
      </Drawer>

      <Drawer open={Boolean(selectedSession)} title={`Subjects · ${selectedSession?.name ?? ''}`} onClose={() => setSelectedSession(null)}>
        <div className="sf-stack">
          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead><tr><th>Code</th><th>Name</th><th>Min</th><th /></tr></thead>
              <tbody>
                {subjects.map((sub) => (
                  <tr key={sub.id}>
                    <td className="mono">{sub.code}</td>
                    <td>{sub.name}</td>
                    <td className="tabular">{sub.durationMinutes}</td>
                    <td>
                      {canWrite && (
                        <Button size="sm" variant="ghost" aria-label={`Delete ${sub.code}`} onClick={() => handleDeleteSubject(sub.id)}>
                          <IconTrash size={14} />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {subjects.length === 0 && (
                  <tr><td colSpan={4} className="muted" style={{ textAlign: 'center' }}>No subjects yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {canWrite && (
            <form onSubmit={handleAddSubject} className="sf-stack" style={{ borderTop: '1px solid var(--sf-border-default)', paddingTop: 16 }}>
              <strong style={{ fontSize: 13.5 }}>Add subject</strong>
              <FormField label="Subject code" htmlFor="subj-code" required>
                <input id="subj-code" className="sf-input" required value={subjCode} onChange={(e) => setSubjCode(e.target.value)} placeholder="CS204" />
              </FormField>
              <FormField label="Subject name" htmlFor="subj-name" required>
                <input id="subj-name" className="sf-input" required value={subjName} onChange={(e) => setSubjName(e.target.value)} placeholder="Operating Systems" />
              </FormField>
              <FormField label="Duration (minutes)" htmlFor="subj-dur" required>
                <input id="subj-dur" type="number" min={15} max={480} className="sf-input" required value={subjDur} onChange={(e) => setSubjDur(Number(e.target.value))} />
              </FormField>
              <Button type="submit" variant="primary" icon={<IconPlus />}>Add subject</Button>
            </form>
          )}
        </div>
      </Drawer>
    </div>
  );
}
