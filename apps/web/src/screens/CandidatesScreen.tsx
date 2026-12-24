import React, { useEffect, useState } from 'react';
import type { Candidate, Subject } from '@seatforge/shared-types';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { IconPlus, IconTrash, IconUpload } from '../components/Icons';
import { Banner, Button, Drawer, FormField, PageHeader, Pagination, SessionStepper, StatusPill, useToast } from '../components/UI';

export default function CandidatesScreen({ sessionId }: { sessionId: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const isCoord = user?.role === 'EXAM_COORDINATOR';

  const [items, setItems] = useState<Candidate[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [candId, setCandId] = useState('');
  const [fullName, setFullName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [group, setGroup] = useState('');
  const [accessible, setAccessible] = useState(false);

  const load = () => {
    const q = new URLSearchParams({ page: String(page), pageSize: '50' });
    if (search) q.set('search', search);
    if (subjectFilter) q.set('subjectCode', subjectFilter);
    apiRequest<{ items: Candidate[]; total: number }>(`/sessions/${sessionId}/candidates?${q}`)
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load candidates'));
  };

  useEffect(() => {
    load();
  }, [sessionId, page, search, subjectFilter]);

  useEffect(() => {
    apiRequest<{ items: Subject[] }>(`/sessions/${sessionId}/subjects`)
      .then((r) => {
        setSubjects(r.items);
        if (r.items[0] && !subjectId) setSubjectId(r.items[0].id);
      })
      .catch(() => {});
  }, [sessionId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/sessions/${sessionId}/candidates`, {
        method: 'POST',
        body: { candidateId: candId, fullName, subjectId, group: group || undefined, accessibilityNeeds: accessible },
      });
      pushToast('Candidate added');
      setDrawerOpen(false);
      setCandId('');
      setFullName('');
      setGroup('');
      setAccessible(false);
      load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Failed to add candidate', 'danger');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/sessions/${sessionId}/candidates/${id}`, { method: 'DELETE' });
      pushToast('Candidate removed');
      load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Could not remove candidate', 'danger');
    }
  };

  return (
    <div className="sf-stack">
      <SessionStepper sessionId={sessionId} activeStep="candidates" onNavigate={navigate} />
      <PageHeader
        title="Candidates"
        description={`${total} registered candidate(s) in this examination session.`}
        actions={
          isCoord ? (
            <>
              <Button icon={<IconUpload size={15} />} onClick={() => navigate(`/sessions/${sessionId}/import`)}>Import CSV/XLSX</Button>
              <Button variant="primary" icon={<IconPlus />} onClick={() => setDrawerOpen(true)}>Add candidate</Button>
            </>
          ) : undefined
        }
      />

      {error && <Banner tone="danger" title="Error">{error}</Banner>}

      <div className="sf-row">
        <input
          className="sf-input"
          style={{ maxWidth: 280 }}
          placeholder="Search ID, name, or group…"
          value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }}
        />
        <select className="sf-select" style={{ maxWidth: 180 }} value={subjectFilter} onChange={(e) => { setPage(1); setSubjectFilter(e.target.value); }}>
          <option value="">All subjects</option>
          {subjects.map((s) => <option key={s.id} value={s.code}>{s.code}</option>)}
        </select>
      </div>

      <div className="sf-table-wrap">
        <table className="sf-table">
          <thead>
            <tr>
              <th>Candidate ID</th>
              <th>Full Name</th>
              <th>Subject</th>
              <th>Group</th>
              <th>Accessible</th>
              <th>Seating Status</th>
              {isCoord && <th />}
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id}>
                <td className="mono">{c.candidateId}</td>
                <td>{c.fullName}</td>
                <td className="mono">{c.subjectCode}</td>
                <td>{c.group || '—'}</td>
                <td>{c.accessibilityNeeds ? <StatusPill tone="info">Required</StatusPill> : 'No'}</td>
                <td>
                  <StatusPill tone={c.allocationStatus === 'SEATED_PUBLISHED' ? 'success' : c.allocationStatus === 'SEATED_PREVIEW' ? 'info' : c.allocationStatus === 'STALE_PREVIEW' ? 'warning' : 'neutral'}>
                    {c.allocationStatus.replace(/_/g, ' ')}
                  </StatusPill>
                </td>
                {isCoord && (
                  <td style={{ textAlign: 'right' }}>
                    <Button size="sm" variant="ghost" aria-label={`Delete ${c.candidateId}`} onClick={() => handleDelete(c.id)}>
                      <IconTrash size={14} />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} pageSize={50} total={total} onPageChange={setPage} />

      <Drawer open={drawerOpen} title="Add candidate" onClose={() => setDrawerOpen(false)}>
        <form onSubmit={handleAdd} className="sf-stack">
          <FormField label="Candidate ID / Roll number" htmlFor="c-id" required>
            <input id="c-id" className="sf-input" required value={candId} onChange={(e) => setCandId(e.target.value)} placeholder="2026-0100" />
          </FormField>
          <FormField label="Full name" htmlFor="c-name" required>
            <input id="c-name" className="sf-input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </FormField>
          <FormField label="Subject" htmlFor="c-subj" required>
            <select id="c-subj" className="sf-select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
            </select>
          </FormField>
          <FormField label="Candidate group / batch" htmlFor="c-grp">
            <input id="c-grp" className="sf-input" value={group} onChange={(e) => setGroup(e.target.value)} placeholder="G1" />
          </FormField>
          <label className="sf-row" style={{ fontSize: 13.5, cursor: 'pointer' }}>
            <input type="checkbox" checked={accessible} onChange={(e) => setAccessible(e.target.checked)} />
            Requires accessible seat
          </label>
          <Button type="submit" variant="primary">Save candidate</Button>
        </form>
      </Drawer>
    </div>
  );
}
