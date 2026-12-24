import React, { useEffect, useState } from 'react';
import type { ExportFormat, ExportType, PlanVersion } from '@seatforge/shared-types';
import { ApiError, apiRequest, downloadFile } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { IconDownload, IconFile } from '../components/Icons';
import { Banner, Button, EmptyState, PageHeader, SessionStepper, StatusPill, useToast } from '../components/UI';

const EXPORT_CARDS: Array<{ type: ExportType; title: string; desc: string; roles: string[] }> = [
  { type: 'SEATING_CHART', title: 'Printable Seating Chart', desc: 'Visual room grids with seat labels, blocked/reserved hatches, accessible badges, and legend.', roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'] },
  { type: 'CANDIDATE_LIST', title: 'Candidate Seat List', desc: 'Alphabetical roll list mapping every candidate to their exam room and exact seat.', roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'] },
  { type: 'ROOM_SUMMARY', title: 'Room Utilization Summary', desc: 'Per-room capacity, assigned candidate count, utilization %, and assigned invigilators.', roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'] },
  { type: 'INVIGILATOR_ROSTER', title: 'Invigilator Duty Roster', desc: 'Time-bounded duty roster scoped automatically to your own duties for Invigilators.', roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR', 'INVIGILATOR'] },
  { type: 'ALLOCATION', title: 'Deterministic Allocation Report', desc: 'Full verification report with snapshot hash, engine version, scores, and assignments.', roles: ['ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR'] },
];

export default function ExportCenterScreen({ sessionId }: { sessionId: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();

  const [versions, setVersions] = useState<PlanVersion[]>([]);
  const [selectedVer, setSelectedVer] = useState<number>(0);
  const [lastHash, setLastHash] = useState<{ fileName: string; checksum: string | null; planHash: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role === 'INVIGILATOR') {
      apiRequest<{ items: Array<{ sessionId: string; versionNumber: number }> }>('/me/duties')
        .then((res) => {
          const match = res.items.find((d) => d.sessionId === sessionId) ?? res.items[0];
          if (match) setSelectedVer(match.versionNumber);
        })
        .catch(() => {});
      return;
    }
    apiRequest<{ items: PlanVersion[] }>(`/sessions/${sessionId}/versions`)
      .then((res) => {
        setVersions(res.items);
        if (res.items[0]) setSelectedVer(res.items[0].versionNumber);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load published versions'));
  }, [sessionId, user]);

  const handleDownload = async (type: ExportType, format: ExportFormat) => {
    if (!selectedVer) return;
    setError(null);
    try {
      const meta = await downloadFile(
        `/sessions/${sessionId}/versions/${selectedVer}/exports/${type}?format=${format}`,
        `seatforge-v${selectedVer}-${type.toLowerCase()}.${format.toLowerCase()}`
      );
      setLastHash(meta);
      pushToast(`Downloaded ${meta.fileName}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Export failed');
    }
  };

  const visibleCards = EXPORT_CARDS.filter((c) => user && c.roles.includes(user.role));

  return (
    <div className="sf-stack">
      {user?.role !== 'VIEWER_AUDITOR' && user?.role !== 'INVIGILATOR' && (
        <SessionStepper sessionId={sessionId} activeStep="exports" onNavigate={navigate} />
      )}
      <PageHeader
        title="PDF & CSV Export Center"
        description="Deterministic exports generated directly from immutable published plan snapshots."
        actions={
          versions.length > 0 ? (
            <select
              className="sf-select"
              style={{ width: 170 }}
              value={selectedVer}
              onChange={(e) => setSelectedVer(Number(e.target.value))}
              aria-label="Select published version"
            >
              {versions.map((v) => (
                <option key={v.versionNumber} value={v.versionNumber}>
                  Version v{v.versionNumber} ({v.status})
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      {error && <Banner tone="danger" title="Export error">{error}</Banner>}
      {lastHash && (
        <Banner tone="success" title={`Generated ${lastHash.fileName}`}>
          <div className="mono" style={{ fontSize: 11.5 }}>
            SHA-256 Checksum: {lastHash.checksum} {lastHash.planHash && `· Plan Hash: ${lastHash.planHash.slice(0, 16)}…`}
          </div>
        </Banner>
      )}

      {!selectedVer ? (
        <EmptyState
          icon={<IconFile size={28} />}
          title="No published version available"
          description="Publish an examination plan first so exports match a verified, immutable snapshot."
          action={user?.role === 'EXAM_COORDINATOR' ? <Button variant="primary" onClick={() => navigate(`/sessions/${sessionId}/publish`)}>Go to Publish</Button> : undefined}
        />
      ) : (
        <div className="sf-grid-2">
          {visibleCards.map((card) => (
            <div key={card.type} className="sf-card sf-stack" style={{ gap: 12 }}>
              <div className="sf-between">
                <strong>{card.title}</strong>
                <StatusPill tone="info">v{selectedVer}</StatusPill>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>{card.desc}</p>
              <div className="sf-row">
                <Button size="sm" variant="primary" icon={<IconDownload size={14} />} onClick={() => handleDownload(card.type, 'PDF')}>
                  Download PDF
                </Button>
                <Button size="sm" icon={<IconDownload size={14} />} onClick={() => handleDownload(card.type, 'CSV')}>
                  Download CSV
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
