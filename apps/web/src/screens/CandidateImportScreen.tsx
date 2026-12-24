import React, { useRef, useState } from 'react';
import type { CommitImportResult, ImportPreview } from '@seatforge/shared-types';
import { ApiError, apiRequest, downloadFile, newIdempotencyKey } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { ForbiddenPage } from '../components/AppShell';
import { IconDownload, IconUpload } from '../components/Icons';
import { Banner, Button, PageHeader, SessionStepper, StatusPill, useToast } from '../components/UI';

export default function CandidateImportScreen({ sessionId }: { sessionId: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [committed, setCommitted] = useState<CommitImportResult | null>(null);
  const [error, setError] = useState<{ message: string; requestId?: string } | null>(null);

  if (user?.role !== 'EXAM_COORDINATOR') {
    return <ForbiddenPage resource="candidate import" />;
  }

  const uploadFile = async (file: File) => {
    setError(null);
    setCommitted(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiRequest<ImportPreview>(`/sessions/${sessionId}/candidate-imports`, {
        method: 'POST',
        body: form,
      });
      setPreview(res);
    } catch (err) {
      setError(err instanceof ApiError ? { message: err.message, requestId: err.requestId } : { message: 'Upload failed' });
    } finally {
      setUploading(false);
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    setCommitting(true);
    setError(null);
    try {
      const res = await apiRequest<CommitImportResult>(
        `/sessions/${sessionId}/candidate-imports/${preview.importId}/commit`,
        {
          method: 'POST',
          idempotencyKey: newIdempotencyKey(),
          body: { mode: 'VALID_ROWS_ONLY', expectedValidRows: preview.validRows },
        }
      );
      setCommitted(res);
      pushToast(`Imported ${res.importedCount} candidate(s)`);
    } catch (err) {
      setError(err instanceof ApiError ? { message: err.message, requestId: err.requestId } : { message: 'Commit failed' });
    } finally {
      setCommitting(false);
    }
  };

  const downloadSample = () => {
    const csv = [
      'candidateId,fullName,subjectCode,group,accessibilityNeeds,email',
      '2026-9001,Asha Nair,CS101,G1,false,asha.nair@example.edu',
      '2026-9002,Karan Mehta,MATH201,G2,true,karan.mehta@example.edu',
      '2026-9003,Nila Das,PHY105,G3,false,nila.das@example.edu',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'seatforge-sample-candidates.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="sf-stack">
      <SessionStepper sessionId={sessionId} activeStep="import" onNavigate={navigate} />
      <PageHeader
        title="Candidate Import"
        description="Upload CSV or XLSX files (max 10 MB, 20,000 rows). Preview validation and duplicates before committing."
        actions={<Button icon={<IconDownload size={15} />} onClick={downloadSample}>Sample CSV template</Button>}
      />

      {error && <Banner tone="danger" title="Import error" requestId={error.requestId}>{error.message}</Banner>}

      {committed && (
        <Banner
          tone="success"
          title={`Committed ${committed.importedCount} candidate(s)`}
          action={<Button size="sm" onClick={() => navigate(`/sessions/${sessionId}/candidates`)}>View candidates</Button>}
        >
          {committed.skippedCount} invalid or duplicate row(s) were skipped.
        </Banner>
      )}

      <div
        className={`sf-dropzone ${dragOver ? 'active' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
        }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) uploadFile(f);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) uploadFile(f);
            e.target.value = '';
          }}
        />
        <IconUpload size={28} />
        <div style={{ fontWeight: 600, marginTop: 8 }}>
          {uploading ? 'Parsing and validating file…' : 'Drop a CSV or XLSX file here, or click to browse'}
        </div>
        <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
          Required columns: <span className="mono">candidateId, fullName, subjectCode</span> · Optional: <span className="mono">group, accessibilityNeeds, email</span>
        </div>
      </div>

      {preview && (
        <div className="sf-card sf-stack">
          <div className="sf-between">
            <div className="sf-row">
              <strong>{preview.fileName}</strong>
              <StatusPill tone="info">{preview.fileType}</StatusPill>
              <StatusPill tone="success">{preview.validRows} valid</StatusPill>
              {preview.invalidRows > 0 && <StatusPill tone="danger">{preview.invalidRows} invalid</StatusPill>}
            </div>
            <div className="sf-row">
              {preview.invalidRows > 0 && (
                <Button
                  size="sm"
                  icon={<IconDownload size={14} />}
                  onClick={() => downloadFile(`/sessions/${sessionId}/candidate-imports/${preview.importId}/error-report`, 'import-errors.csv')}
                >
                  Download error CSV
                </Button>
              )}
              <Button
                variant="primary"
                disabled={preview.validRows === 0 || Boolean(committed)}
                loading={committing}
                onClick={handleCommit}
              >
                Commit {preview.validRows} valid row(s)
              </Button>
            </div>
          </div>

          <div className="sf-table-wrap" style={{ maxHeight: 380, overflow: 'auto' }}>
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Candidate ID</th>
                  <th>Full Name</th>
                  <th>Subject</th>
                  <th>Group</th>
                  <th>Accessible</th>
                  <th>Status / Errors</th>
                </tr>
              </thead>
              <tbody>
                {preview.previewRows.map((r) => (
                  <tr key={r.rowNumber}>
                    <td className="tabular">{r.rowNumber}</td>
                    <td className="mono">{r.candidateId ?? '—'}</td>
                    <td>{r.fullName ?? '—'}</td>
                    <td className="mono">{r.subjectCode ?? '—'}</td>
                    <td>{r.group ?? '—'}</td>
                    <td>{r.accessibilityNeeds ? 'Yes' : 'No'}</td>
                    <td>
                      {r.valid ? (
                        <StatusPill tone="success">Valid</StatusPill>
                      ) : (
                        <span style={{ color: 'var(--sf-danger-fg)', fontSize: 12.5 }}>
                          {r.errors.map((e) => e.message).join(' · ')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
