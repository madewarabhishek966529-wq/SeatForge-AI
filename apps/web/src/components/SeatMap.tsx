import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SeatState } from '@seatforge/shared-types';
import { Button } from './UI';
import { IconSearch } from './Icons';

export interface SeatMapCellData {
  row: number;
  column: number;
  state: SeatState;
  reservedReason?: string | null;
  occupant?: {
    candidateId: string;
    fullName?: string;
    subjectCode?: string;
    group?: string | null;
  } | null;
  conflict?: boolean;
}

export interface SeatMapProps {
  roomName: string;
  rows: number;
  columns: number;
  cells: SeatMapCellData[];
  mode: 'edit' | 'assign' | 'view';
  selectedKeys: Set<string>;
  highlightKeys?: Set<string>;
  onSelectChange: (next: Set<string>, anchor?: string) => void;
  onQuickAction?: (action: 'BLOCK' | 'RESERVE' | 'ACCESSIBLE' | 'CLEAR') => void;
  onInspectSeat?: (cell: SeatMapCellData) => void;
  activeTool?: 'SELECT' | 'BLOCK' | 'RESERVE' | 'ACCESSIBLE' | 'CLEAR';
}

export function seatKey(row: number, col: number): string {
  return `${row}:${col}`;
}

export function formatSeatCode(row: number, col: number): string {
  const rowLetter = row < 26 ? String.fromCharCode(65 + row) : `R${row + 1}`;
  return `${rowLetter}${col + 1}`;
}

interface CellProps {
  cell: SeatMapCellData;
  cellSize: number;
  mode: 'edit' | 'assign' | 'view';
  selected: boolean;
  highlighted: boolean;
  focused: boolean;
  onPointerActivate: (cell: SeatMapCellData, e: React.MouseEvent) => void;
  onFocusCell: (r: number, c: number) => void;
  compact: boolean;
}

const SeatCell = memo(function SeatCell({
  cell,
  cellSize,
  mode,
  selected,
  highlighted,
  focused,
  onPointerActivate,
  onFocusCell,
  compact,
}: CellProps) {
  const code = formatSeatCode(cell.row, cell.column);
  const isAssigned = Boolean(cell.occupant);
  const baseClass =
    cell.state === 'BLOCKED'
      ? 'state-blocked'
      : cell.state === 'RESERVED'
      ? 'state-reserved'
      : isAssigned
      ? 'state-assigned'
      : 'state-usable';

  const accessibleLabel = [
    code,
    `row ${cell.row + 1} column ${cell.column + 1}`,
    cell.conflict ? 'Conflict' : cell.state === 'BLOCKED' ? 'Blocked' : cell.state === 'RESERVED' ? 'Reserved' : isAssigned ? 'Assigned' : 'Available',
    cell.state === 'ACCESSIBLE' ? 'accessible seat' : '',
    cell.occupant ? `candidate ${cell.occupant.candidateId}` : '',
    selected ? 'selected' : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <button
      type="button"
      role="gridcell"
      tabIndex={focused ? 0 : -1}
      aria-label={accessibleLabel}
      aria-selected={selected}
      data-seat={seatKey(cell.row, cell.column)}
      title={
        cell.occupant
          ? `${code} · ${cell.occupant.candidateId} ${cell.occupant.fullName || ''} (${cell.occupant.subjectCode || ''})`
          : cell.state === 'RESERVED' && cell.reservedReason
          ? `${code} · Reserved: ${cell.reservedReason}`
          : accessibleLabel
      }
      className={`sf-seat-cell ${baseClass} ${selected ? 'is-selected' : ''} ${cell.conflict ? 'is-conflict' : ''} ${highlighted ? 'is-highlight' : ''}`}
      style={{ width: cellSize, height: cellSize }}
      onClick={(e) => onPointerActivate(cell, e)}
      onFocus={() => onFocusCell(cell.row, cell.column)}
    >
      <span className="sf-seat-code">{compact ? (cell.state === 'BLOCKED' ? 'X' : cell.state === 'RESERVED' ? 'R' : code) : code}</span>
      {!compact && mode !== 'edit' && cell.occupant && (
        <span className="sf-seat-sub">{cell.occupant.candidateId.slice(-4)}</span>
      )}
      {!compact && cell.state === 'BLOCKED' && <span className="sf-seat-sub">BLK</span>}
      {!compact && cell.state === 'RESERVED' && <span className="sf-seat-sub">RES</span>}
      {cell.state === 'ACCESSIBLE' && <span className="sf-seat-acc-badge" aria-hidden="true">A</span>}
    </button>
  );
});

export function SeatLegend() {
  return (
    <div className="sf-legend" role="list" aria-label="Seat state legend">
      <span className="sf-legend-item" role="listitem"><span className="sf-legend-swatch sf-seat-cell state-usable" /> Available</span>
      <span className="sf-legend-item" role="listitem"><span className="sf-legend-swatch sf-seat-cell state-assigned" /> Assigned</span>
      <span className="sf-legend-item" role="listitem"><span className="sf-legend-swatch sf-seat-cell state-blocked" /> Blocked</span>
      <span className="sf-legend-item" role="listitem"><span className="sf-legend-swatch sf-seat-cell state-reserved" /> Reserved</span>
      <span className="sf-legend-item" role="listitem"><span className="sf-legend-swatch sf-seat-cell is-selected" /> Selected</span>
      <span className="sf-legend-item" role="listitem"><span className="sf-legend-swatch sf-seat-cell is-conflict" /> Conflict</span>
      <span className="sf-legend-item" role="listitem">
        <span className="sf-legend-swatch" style={{ background: 'var(--sf-seat-acc-bg)', color: 'var(--sf-seat-acc-fg)', fontWeight: 800, fontSize: 10 }}>A</span>
        Accessible
      </span>
    </div>
  );
}

/**
 * 120fps GPU-composited interactive SeatMap implementing SEAT_MAP_SPEC v1.0.
 * Uses rAF-mutated translate3d/scale transform on DOM ref so pan/zoom never triggers React re-renders.
 */
export function SeatMap({
  roomName,
  rows,
  columns,
  cells,
  mode,
  selectedKeys,
  highlightKeys,
  onSelectChange,
  onQuickAction,
  onInspectSeat,
  activeTool = 'SELECT',
}: SeatMapProps) {
  const [zoom, setZoom] = useState(1);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [jumpQuery, setJumpQuery] = useState('');
  const [focusPos, setFocusPos] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [showHelp, setShowHelp] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<string | null>(null);
  const transformRef = useRef({ scale: 1, tx: 0, ty: 0 });
  const rafRef = useRef<number | null>(null);
  const panStateRef = useRef<{ active: boolean; startX: number; startY: number; origTx: number; origTy: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origTx: 0,
    origTy: 0,
  });

  const applyGpuTransform = useCallback(() => {
    rafRef.current = null;
    const el = stageRef.current;
    if (!el) return;
    const { scale, tx, ty } = transformRef.current;
    el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
  }, []);

  const scheduleTransform = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(applyGpuTransform);
    }
  }, [applyGpuTransform]);

  useEffect(() => {
    transformRef.current.scale = zoom;
    scheduleTransform();
  }, [zoom, scheduleTransform]);

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  const cellLookup = useMemo(() => {
    const m = new Map<string, SeatMapCellData>();
    for (const c of cells) m.set(seatKey(c.row, c.column), c);
    return m;
  }, [cells]);

  const counts = useMemo(() => {
    let blocked = 0;
    let reserved = 0;
    let accessible = 0;
    let assigned = 0;
    for (const c of cells) {
      if (c.state === 'BLOCKED') blocked++;
      else if (c.state === 'RESERVED') reserved++;
      if (c.state === 'ACCESSIBLE') accessible++;
      if (c.occupant) assigned++;
    }
    const usable = rows * columns - blocked - reserved;
    return { usable, blocked, reserved, accessible, assigned };
  }, [cells, rows, columns]);

  const cellSize = zoom < 0.75 ? 32 : mode === 'edit' ? 40 : 44;
  const compact = zoom < 0.75;

  const focusDomSeat = useCallback((r: number, c: number) => {
    const nr = Math.max(0, Math.min(rows - 1, r));
    const nc = Math.max(0, Math.min(columns - 1, c));
    setFocusPos({ r: nr, c: nc });
    const btn = stageRef.current?.querySelector(`[data-seat="${seatKey(nr, nc)}"]`) as HTMLElement | null;
    btn?.focus();
    btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [rows, columns]);

  const handlePointerActivate = useCallback(
    (cell: SeatMapCellData, e: React.MouseEvent) => {
      const key = seatKey(cell.row, cell.column);
      if (mode === 'edit' && activeTool !== 'SELECT' && onQuickAction) {
        onSelectChange(new Set([key]), key);
        if (activeTool === 'BLOCK') onQuickAction('BLOCK');
        else if (activeTool === 'RESERVE') onQuickAction('RESERVE');
        else if (activeTool === 'ACCESSIBLE') onQuickAction('ACCESSIBLE');
        else if (activeTool === 'CLEAR') onQuickAction('CLEAR');
        return;
      }

      if (e.shiftKey && anchorRef.current) {
        const [ar, ac] = anchorRef.current.split(':').map(Number);
        const r0 = Math.min(ar!, cell.row);
        const r1 = Math.max(ar!, cell.row);
        const c0 = Math.min(ac!, cell.column);
        const c1 = Math.max(ac!, cell.column);
        const next = new Set(selectedKeys);
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) next.add(seatKey(r, c));
        }
        onSelectChange(next, key);
      } else if (e.ctrlKey || e.metaKey) {
        const next = new Set(selectedKeys);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        anchorRef.current = key;
        onSelectChange(next, key);
      } else {
        anchorRef.current = key;
        onSelectChange(new Set([key]), key);
        onInspectSeat?.(cell);
      }
    },
    [mode, activeTool, onQuickAction, onSelectChange, selectedKeys, onInspectSeat]
  );

  const selectRow = (r: number) => {
    const next = new Set<string>();
    for (let c = 0; c < columns; c++) next.add(seatKey(r, c));
    onSelectChange(next);
  };

  const selectCol = (c: number) => {
    const next = new Set<string>();
    for (let r = 0; r < rows; r++) next.add(seatKey(r, c));
    onSelectChange(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); focusDomSeat(focusPos.r, focusPos.c + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); focusDomSeat(focusPos.r, focusPos.c - 1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); focusDomSeat(focusPos.r + 1, focusPos.c); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusDomSeat(focusPos.r - 1, focusPos.c); }
    else if (e.key === 'Home') { e.preventDefault(); focusDomSeat(e.ctrlKey ? 0 : focusPos.r, 0); }
    else if (e.key === 'End') { e.preventDefault(); focusDomSeat(e.ctrlKey ? rows - 1 : focusPos.r, columns - 1); }
    else if (e.key === 'PageDown') { e.preventDefault(); focusDomSeat(focusPos.r + 5, focusPos.c); }
    else if (e.key === 'PageUp') { e.preventDefault(); focusDomSeat(focusPos.r - 5, focusPos.c); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2)))); }
    else if (e.key === '-') { e.preventDefault(); setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2)))); }
    else if (e.key === '0') { e.preventDefault(); transformRef.current = { scale: 1, tx: 0, ty: 0 }; setZoom(1); scheduleTransform(); }
    else if (e.key === '?') { e.preventDefault(); setShowHelp((v) => !v); }
    else if (e.key === 'Escape') { onSelectChange(new Set()); setShowHelp(false); }
    else if (mode === 'edit' && onQuickAction && selectedKeys.size > 0) {
      if (e.key.toLowerCase() === 'b') { e.preventDefault(); onQuickAction('BLOCK'); }
      else if (e.key.toLowerCase() === 'r') { e.preventDefault(); onQuickAction('RESERVE'); }
      else if (e.key.toLowerCase() === 'a') { e.preventDefault(); onQuickAction('ACCESSIBLE'); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); onQuickAction('CLEAR'); }
    }
  };

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const q = jumpQuery.trim().toUpperCase();
    if (!q) return;
    // Match seat code (e.g., B4) or candidate ID substring
    const found = cells.find(
      (c) =>
        formatSeatCode(c.row, c.column) === q ||
        (c.occupant?.candidateId.toUpperCase().includes(q) ?? false)
    );
    if (found) {
      const k = seatKey(found.row, found.column);
      onSelectChange(new Set([k]), k);
      focusDomSeat(found.row, found.column);
      onInspectSeat?.(found);
    }
  };

  const onViewportPointerDown = (e: React.PointerEvent) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      panStateRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origTx: transformRef.current.tx,
        origTy: transformRef.current.ty,
      };
      viewportRef.current?.classList.add('panning');
    }
  };
  const onViewportPointerMove = (e: React.PointerEvent) => {
    if (!panStateRef.current.active) return;
    transformRef.current.tx = panStateRef.current.origTx + (e.clientX - panStateRef.current.startX);
    transformRef.current.ty = panStateRef.current.origTy + (e.clientY - panStateRef.current.startY);
    scheduleTransform();
  };
  const onViewportPointerUp = () => {
    if (!panStateRef.current.active) return;
    panStateRef.current.active = false;
    viewportRef.current?.classList.remove('panning');
  };

  const rowIndexes = useMemo(() => Array.from({ length: rows }, (_, i) => i), [rows]);
  const colIndexes = useMemo(() => Array.from({ length: columns }, (_, i) => i), [columns]);

  return (
    <div className="sf-seatmap-shell" onKeyDown={handleKeyDown}>
      <div className="sf-between">
        <div style={{ fontSize: 13 }} className="tabular">
          <strong>{roomName}</strong> · Usable <strong>{counts.usable}</strong> · Blocked {counts.blocked} · Reserved {counts.reserved} · Accessible {counts.accessible}
          {mode !== 'edit' && <> · Assigned <strong>{counts.assigned}</strong></>}
        </div>

        <div className="sf-row">
          <form onSubmit={handleJump} className="sf-row" style={{ gap: 4 }}>
            <input
              type="text"
              className="sf-input"
              style={{ width: 130, height: 30 }}
              placeholder={mode === 'edit' ? 'Go to seat (B4)' : 'Find seat/ID'}
              value={jumpQuery}
              onChange={(e) => setJumpQuery(e.target.value)}
              aria-label="Go to seat or candidate"
            />
            <Button size="sm" type="submit" aria-label="Jump"><IconSearch size={14} /></Button>
          </form>

          <Button size="sm" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))} aria-label="Zoom out">−</Button>
          <span className="tabular" style={{ fontSize: 12, minWidth: 38, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
          <Button size="sm" onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))} aria-label="Zoom in">+</Button>
          <Button size="sm" onClick={() => { transformRef.current = { scale: 1, tx: 0, ty: 0 }; setZoom(1); scheduleTransform(); }}>Reset</Button>
          <Button size="sm" onClick={() => setViewMode((v) => (v === 'grid' ? 'table' : 'grid'))}>
            {viewMode === 'grid' ? 'View as table' : 'View as grid'}
          </Button>
        </div>
      </div>

      {showHelp && (
        <div className="sf-banner sf-banner-info" role="note">
          <div className="sf-banner-body sf-banner-text">
            <strong>Keyboard shortcuts:</strong> Arrow keys move · Home/End jump row · Shift+Click selects range · Ctrl+Click toggles · +/−/0 zoom · Alt+Drag pans
            {mode === 'edit' && ' · B Block · R Reserve · A Accessible · Delete Clear'}
          </div>
        </div>
      )}

      {viewMode === 'grid' ? (
        <div
          ref={viewportRef}
          className="sf-seatmap-viewport"
          onPointerDown={onViewportPointerDown}
          onPointerMove={onViewportPointerMove}
          onPointerUp={onViewportPointerUp}
          onPointerLeave={onViewportPointerUp}
        >
          <div ref={stageRef} className="sf-seatmap-stage" role="grid" aria-label={`Seat map, ${roomName}, ${rows} rows by ${columns} columns`} aria-rowcount={rows} aria-colcount={columns}>
            <div className="sf-board-bar">FRONT / BOARD</div>

            <div className="sf-seat-grid-row">
              <div style={{ width: 30, flexShrink: 0 }} />
              {colIndexes.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="sf-seat-header-btn tabular"
                  style={{ width: cellSize }}
                  onClick={() => mode === 'edit' && selectCol(c)}
                  title={mode === 'edit' ? `Select column ${c + 1}` : `Column ${c + 1}`}
                >
                  {c + 1}
                </button>
              ))}
            </div>

            {rowIndexes.map((r) => {
              const rowLetter = r < 26 ? String.fromCharCode(65 + r) : `R${r + 1}`;
              return (
                <div key={r} className="sf-seat-grid-row" role="row" aria-label={`Row ${rowLetter}`}>
                  <button
                    type="button"
                    className="sf-seat-header-btn"
                    style={{ height: cellSize }}
                    onClick={() => mode === 'edit' && selectRow(r)}
                    title={mode === 'edit' ? `Select row ${rowLetter}` : `Row ${rowLetter}`}
                  >
                    {rowLetter}
                  </button>
                  {colIndexes.map((c) => {
                    const key = seatKey(r, c);
                    const cell = cellLookup.get(key) ?? { row: r, column: c, state: 'USABLE' as SeatState };
                    return (
                      <SeatCell
                        key={key}
                        cell={cell}
                        cellSize={cellSize}
                        mode={mode}
                        selected={selectedKeys.has(key)}
                        highlighted={Boolean(highlightKeys?.has(key))}
                        focused={focusPos.r === r && focusPos.c === c}
                        onPointerActivate={handlePointerActivate}
                        onFocusCell={(fr, fc) => setFocusPos({ r: fr, c: fc })}
                        compact={compact}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="sf-table-wrap" style={{ maxHeight: 420, overflow: 'auto' }}>
          <table className="sf-table">
            <thead>
              <tr>
                <th>Seat</th>
                <th>State</th>
                <th>Accessible</th>
                {mode !== 'edit' && <th>Candidate</th>}
                {mode !== 'edit' && <th>Subject</th>}
              </tr>
            </thead>
            <tbody>
              {cells.map((c) => (
                <tr key={seatKey(c.row, c.column)}>
                  <td className="mono">{formatSeatCode(c.row, c.column)}</td>
                  <td>{c.conflict ? 'Conflict' : c.state}</td>
                  <td>{c.state === 'ACCESSIBLE' ? 'Yes' : 'No'}</td>
                  {mode !== 'edit' && <td>{c.occupant ? `${c.occupant.candidateId} ${c.occupant.fullName || ''}` : '—'}</td>}
                  {mode !== 'edit' && <td>{c.occupant?.subjectCode || '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="sf-between">
        <SeatLegend />
        {selectedKeys.size > 0 && (
          <span className="muted tabular" style={{ fontSize: 12 }} aria-live="polite">
            {selectedKeys.size} seat(s) selected
          </span>
        )}
      </div>
    </div>
  );
}
