import React, { useEffect, useState } from 'react';
import type { AuditEntry } from '@seatforge/shared-types';
import { ApiError, apiRequest, downloadFile } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ForbiddenPage } from '../components/AppShell';
import { IconDownload } from '../components/Icons';
import { Banner, Button, PageHeader, Pagination, StatusPill } from '../components/UI';

export default function AuditLogScreen() {
  const { user } = useAuth();
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [outcome, setOutcome] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (user?.role !== 'ADMINISTRATOR' && user?.role !== 'VIEWER_AUDITOR') {
    return <ForbiddenPage resource="the audit log" />;
  }

  useEffect(() => {
    const q = new URLSearchParams({ page: String(page), pageSize: '50' });
    if (search) q.set('search', search);
    if (outcome) q.set('outcome', outcome);
    apiRequest<{ items: AuditEntry[]; total: number }>(`/audit-entries?${q}`)
      .then((r) => { setItems(r.items); setTotal(r.total); })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load audit log'));
  }, [page, search, outcome]);

  return (
    <div className="sf-stack">
      <PageHeader
        title="Audit Log"
        description="Append-only record of authentication, mutations, access denials, publishing, and exports."
        actions={
          <Button icon={<IconDownload size={15} />} onClick={() => downloadFile('/audit-entries/export', 'seatforge-audit-log.csv')}>
            Export CSV
          </Button>
        }
      />

      {error && <Banner tone="danger" title="Error">{error}</Banner>}

      <div className="sf-row">
        <input className="sf-input" style={{ maxWidth: 280 }} placeholder="Search actor, action, or entity…" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <select className="sf-select" style={{ maxWidth: 160 }} value={outcome} onChange={(e) => { setPage(1); setOutcome(e.target.value); }}>
          <option value="">All outcomes</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="DENIED">DENIED</option>
          <option value="FAILED">FAILED</option>
        </select>
      </div>

      <div className="sf-table-wrap">
        <table className="sf-table">
          <thead><tr><th>Timestamp (UTC)</th><th>Actor</th><th>Action</th><th>Outcome</th><th>Entity</th><th>Request ID</th></tr></thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.id}>
                <td className="tabular muted">{e.occurredAt.slice(0, 19).replace('T', ' ')}</td>
                <td>{e.actorName ?? 'System'}<div className="muted" style={{ fontSize: 11.5 }}>{e.actorRole ?? ''}</div></td>
                <td className="mono">{e.action}</td>
                <td><StatusPill tone={e.outcome === 'SUCCESS' ? 'success' : 'danger'}>{e.outcome}</StatusPill></td>
                <td className="mono">{e.entityType}{e.entityId ? `:${e.entityId.slice(0, 12)}` : ''}</td>
                <td className="mono muted">{e.requestId.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} pageSize={50} total={total} onPageChange={setPage} />
    </div>
  );
}
