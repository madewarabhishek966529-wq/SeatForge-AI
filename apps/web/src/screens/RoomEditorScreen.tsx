import React, { useEffect, useMemo, useState } from 'react';
import type { Room, SeatMap as SeatMapDto, SeatOverride, SeatState } from '@seatforge/shared-types';
import { ApiError, apiRequest } from '../lib/api';
import { useRouter } from '../lib/router';
import { formatSeatCode, SeatMap, seatKey, type SeatMapCellData } from '../components/SeatMap';
import { Banner, Button, FormField, PageHeader, useToast } from '../components/UI';

type Tool = 'SELECT' | 'BLOCK' | 'RESERVE' | 'ACCESSIBLE' | 'CLEAR';

export default function RoomEditorScreen({ roomId }: { roomId: string }) {
  const { navigate, setDirtyGuard } = useRouter();
  const { pushToast } = useToast();

  const [room, setRoom] = useState<Room | null>(null);
  const [overrides, setOverrides] = useState<Map<string, { state: SeatState; reason?: string | null }>>(new Map());
  const [undoStack, setUndoStack] = useState<Array<Map<string, { state: SeatState; reason?: string | null }>>>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [tool, setTool] = useState<Tool>('SELECT');
  const [reservedReason, setReservedReason] = useState('Faculty desk');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDirtyGuard(dirty, 'You have unsaved seat map changes. Leave without saving?');
    return () => setDirtyGuard(false);
  }, [dirty, setDirtyGuard]);

  useEffect(() => {
    Promise.all([
      apiRequest<Room>(`/rooms/${roomId}`),
      apiRequest<SeatMapDto>(`/rooms/${roomId}/seat-map`),
    ])
      .then(([rm, sm]) => {
        setRoom(rm);
        const m = new Map<string, { state: SeatState; reason?: string | null }>();
        for (const s of sm.seats) m.set(seatKey(s.row, s.column), { state: s.state, reason: s.reservedReason });
        setOverrides(m);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load seat map'));
  }, [roomId]);

  const applyToKeys = (keys: Set<string>, action: 'BLOCK' | 'RESERVE' | 'ACCESSIBLE' | 'CLEAR') => {
    if (keys.size === 0) return;
    setUndoStack((s) => [...s.slice(-19), new Map(overrides)]);
    const next = new Map(overrides);
    for (const k of keys) {
      if (action === 'CLEAR') next.delete(k);
      else if (action === 'BLOCK') next.set(k, { state: 'BLOCKED', reason: null });
      else if (action === 'RESERVE') next.set(k, { state: 'RESERVED', reason: reservedReason || 'Reserved' });
      else if (action === 'ACCESSIBLE') {
        if (next.get(k)?.state === 'ACCESSIBLE') next.delete(k);
        else next.set(k, { state: 'ACCESSIBLE', reason: null });
      }
    }
    setOverrides(next);
    setDirty(true);
  };

  const handleUndo = () => {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    setOverrides(prev);
    setUndoStack((s) => s.slice(0, -1));
    setDirty(true);
  };

  const handleSave = async () => {
    if (!room) return;
    setSaving(true);
    setError(null);
    try {
      const seats: SeatOverride[] = [];
      for (const [k, v] of overrides.entries()) {
        const [r, c] = k.split(':').map(Number);
        seats.push({ row: r!, column: c!, state: v.state, reservedReason: v.reason });
      }
      await apiRequest(`/rooms/${room.id}/seat-map`, { method: 'PUT', body: { seats } });
      setDirty(false);
      pushToast('Seat map saved. Dependent draft allocations marked stale.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save seat map');
    } finally {
      setSaving(false);
    }
  };

  const cells: SeatMapCellData[] = useMemo(() => {
    if (!room) return [];
    const list: SeatMapCellData[] = [];
    for (let r = 0; r < room.rows; r++) {
      for (let c = 0; c < room.columns; c++) {
        const ov = overrides.get(seatKey(r, c));
        list.push({ row: r, column: c, state: ov?.state ?? 'USABLE', reservedReason: ov?.reason ?? null });
      }
    }
    return list;
  }, [room, overrides]);

  if (!room) {
    return error ? <Banner tone="danger" title="Error">{error}</Banner> : <div className="muted">Loading seat map…</div>;
  }

  return (
    <div className="sf-stack">
      <PageHeader
        title={`Seat Map · ${room.name}`}
        description={`${room.building} · ${room.rows}×${room.columns} grid (${room.capacity} total seats)`}
        actions={
          <>
            <Button onClick={() => navigate('/rooms')}>Back to rooms</Button>
            <Button disabled={undoStack.length === 0} onClick={handleUndo}>Undo</Button>
            <Button variant="primary" loading={saving} disabled={!dirty} onClick={handleSave}>
              {dirty ? 'Save changes' : 'Saved'}
            </Button>
          </>
        }
      />

      {error && <Banner tone="danger" title="Save error">{error}</Banner>}
      {dirty && (
        <Banner tone="warning" title="Unsaved changes">
          Saving updates usable capacity and marks draft allocations referencing this room as stale. Published plans remain immutable.
        </Banner>
      )}

      <div className="sf-editor-layout">
        <div className="sf-card sf-stack" style={{ gap: 8, padding: 14 }}>
          <strong style={{ fontSize: 12.5 }}>Tools</strong>
          {(['SELECT', 'BLOCK', 'RESERVE', 'ACCESSIBLE', 'CLEAR'] as Tool[]).map((t) => (
            <Button
              key={t}
              size="sm"
              variant={tool === t ? 'primary' : 'secondary'}
              style={{ justifyContent: 'flex-start' }}
              onClick={() => setTool(t)}
            >
              {t === 'SELECT' ? 'Select' : t === 'BLOCK' ? 'Block (B)' : t === 'RESERVE' ? 'Reserve (R)' : t === 'ACCESSIBLE' ? 'Accessible (A)' : 'Clear (Del)'}
            </Button>
          ))}
          <div style={{ borderTop: '1px solid var(--sf-border-default)', paddingTop: 10, marginTop: 4 }}>
            <FormField label="Reserved reason" htmlFor="res-reason">
              <input id="res-reason" className="sf-input" style={{ height: 30, fontSize: 12 }} value={reservedReason} onChange={(e) => setReservedReason(e.target.value)} />
            </FormField>
          </div>
        </div>

        <div className="sf-card">
          <SeatMap
            roomName={room.name}
            rows={room.rows}
            columns={room.columns}
            cells={cells}
            mode="edit"
            activeTool={tool}
            selectedKeys={selected}
            onSelectChange={setSelected}
            onQuickAction={(action) => applyToKeys(selected, action)}
          />
        </div>

        <div className="sf-card sf-stack" style={{ gap: 10, padding: 16 }}>
          <strong style={{ fontSize: 13.5 }}>Inspector</strong>
          {selected.size === 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
              Click a seat, Shift+Click a range, or click a row/column header to bulk edit.
            </p>
          ) : (
            <>
              <div className="tabular" style={{ fontSize: 13 }}>
                <strong>{selected.size}</strong> seat(s) selected
                {selected.size === 1 && (
                  <div className="mono muted" style={{ marginTop: 4 }}>
                    {(() => {
                      const k = Array.from(selected)[0]!;
                      const [r, c] = k.split(':').map(Number);
                      return `${formatSeatCode(r!, c!)} · ${overrides.get(k)?.state ?? 'USABLE'}`;
                    })()}
                  </div>
                )}
              </div>
              <div className="sf-stack" style={{ gap: 6 }}>
                <Button size="sm" onClick={() => applyToKeys(selected, 'BLOCK')}>Mark Blocked</Button>
                <Button size="sm" onClick={() => applyToKeys(selected, 'RESERVE')}>Mark Reserved</Button>
                <Button size="sm" onClick={() => applyToKeys(selected, 'ACCESSIBLE')}>Toggle Accessible</Button>
                <Button size="sm" onClick={() => applyToKeys(selected, 'CLEAR')}>Reset to Available</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
