import React, { useEffect, useState } from 'react';
import type { AvailabilityWindow, InvigilatorSummary } from '@seatforge/shared-types';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { IconPlus, IconTrash } from '../components/Icons';
import { Banner, Button, FormField, PageHeader, useToast } from '../components/UI';

export default function AvailabilityScreen() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const isCoord = user?.role === 'EXAM_COORDINATOR';

  const [windows, setWindows] = useState<AvailabilityWindow[]>([]);
  const [invigilators, setInvigilators] = useState<InvigilatorSummary[]>([]);
  const [userId, setUserId] = useState('');
  const [date, setDate] = useState('2026-12-29');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('18:00');
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    apiRequest<{ items: AvailabilityWindow[] }>('/availability?pageSize=100')
      .then((r) => setWindows(r.items))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load availability'));
  };

  useEffect(() => {
    load();
    if (isCoord) {
      apiRequest<{ items: InvigilatorSummary[] }>('/invigilators')
        .then((r) => {
          setInvigilators(r.items);
          if (r.items[0]) setUserId(r.items[0].id);
        })
        .catch(() => {});
    }
  }, [isCoord]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/availability', {
        method: 'POST',
        body: {
          userId: isCoord ? userId : undefined,
          startsAt: `${date}T${startTime}:00Z`,
          endsAt: `${date}T${endTime}:00Z`,
        },
      });
      pushToast('Availability window added');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add availability');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/availability/${id}`, { method: 'DELETE' });
      setWindows((prev) => prev.filter((w) => w.id !== id));
      pushToast('Availability window removed');
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Delete failed', 'danger');
    }
  };

  return (
    <div className="sf-stack">
      <PageHeader
        title="Invigilator Availability"
        description={isCoord ? 'Manage availability windows across all active invigilators.' : 'Declare the date and time windows when you are available for invigilation.'}
      />

      {error && <Banner tone="danger" title="Availability error">{error}</Banner>}

      <form onSubmit={handleAdd} className="sf-card">
        <div className="sf-row" style={{ alignItems: 'flex-end' }}>
          {isCoord && (
            <div style={{ minWidth: 220, flex: 1 }}>
              <FormField label="Invigilator" htmlFor="av-inv">
                <select id="av-inv" className="sf-select" value={userId} onChange={(e) => setUserId(e.target.value)}>
                  {invigilators.map((i) => <option key={i.id} value={i.id}>{i.fullName}</option>)}
                </select>
              </FormField>
            </div>
          )}
          <div style={{ width: 160 }}>
            <FormField label="Date" htmlFor="av-date">
              <input id="av-date" type="date" className="sf-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </FormField>
          </div>
          <div style={{ width: 120 }}>
            <FormField label="From (UTC)" htmlFor="av-start">
              <input id="av-start" type="time" className="sf-input" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </FormField>
          </div>
          <div style={{ width: 120 }}>
            <FormField label="Until (UTC)" htmlFor="av-end">
              <input id="av-end" type="time" className="sf-input" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </FormField>
          </div>
          <Button type="submit" variant="primary" icon={<IconPlus />}>Add window</Button>
        </div>
      </form>

      <div className="sf-table-wrap">
        <table className="sf-table">
          <thead><tr><th>Invigilator</th><th>Date</th><th>Window (UTC)</th><th /></tr></thead>
          <tbody>
            {windows.map((w) => (
              <tr key={w.id}>
                <td><strong>{w.userName}</strong></td>
                <td className="tabular">{w.startsAt.slice(0, 10)}</td>
                <td className="tabular">{w.startsAt.slice(11, 16)} – {w.endsAt.slice(11, 16)}</td>
                <td style={{ textAlign: 'right' }}>
                  <Button size="sm" variant="ghost" aria-label="Remove window" onClick={() => handleDelete(w.id)}>
                    <IconTrash size={14} />
                  </Button>
                </td>
              </tr>
            ))}
            {windows.length === 0 && (
              <tr><td colSpan={4} className="muted" style={{ textAlign: 'center' }}>No availability windows recorded.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
