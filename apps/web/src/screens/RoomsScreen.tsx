import React, { useEffect, useState } from 'react';
import type { Room } from '@seatforge/shared-types';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { IconEdit, IconPlus, IconTrash } from '../components/Icons';
import { Banner, Button, Drawer, FormField, PageHeader, StatusPill, useToast } from '../components/UI';

export default function RoomsScreen() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const isAdmin = user?.role === 'ADMINISTRATOR';

  const [rooms, setRooms] = useState<Room[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [name, setName] = useState('');
  const [building, setBuilding] = useState('');
  const [rows, setRows] = useState(6);
  const [cols, setCols] = useState(8);

  const load = () => {
    apiRequest<{ items: Room[] }>('/rooms?pageSize=100')
      .then((r) => setRooms(r.items))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load rooms'));
  };
  useEffect(load, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/rooms', { method: 'POST', body: { name, building, rows, columns: cols } });
      pushToast(`Room ${name} created`);
      setDrawerOpen(false);
      setName('');
      setBuilding('');
      load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Failed to create room', 'danger');
    }
  };

  const handleDelete = async (room: Room) => {
    if (!window.confirm(`Delete room "${room.name}"?`)) return;
    try {
      await apiRequest(`/rooms/${room.id}`, { method: 'DELETE' });
      pushToast('Room deleted');
      load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Cannot delete room', 'danger');
    }
  };

  return (
    <div className="sf-stack">
      <PageHeader
        title="Rooms & Seat Maps"
        description="Configure physical hall dimensions and edit blocked, reserved, or accessible seats."
        actions={isAdmin ? <Button variant="primary" icon={<IconPlus />} onClick={() => setDrawerOpen(true)}>Add room</Button> : undefined}
      />

      {error && <Banner tone="danger" title="Error">{error}</Banner>}

      <div className="sf-grid-3">
        {rooms.map((r) => (
          <div key={r.id} className="sf-card sf-stack" style={{ gap: 12 }}>
            <div className="sf-between">
              <div>
                <div style={{ fontWeight: 600, fontSize: 15.5 }}>{r.name}</div>
                <div className="muted" style={{ fontSize: 12.5 }}>{r.building}</div>
              </div>
              {r.inUse && <StatusPill tone="info">In use</StatusPill>}
            </div>

            <div className="sf-row tabular" style={{ fontSize: 13 }}>
              <span><strong>{r.rows}×{r.columns}</strong> grid</span>
              <span>·</span>
              <span><strong>{r.usableSeats}</strong> usable / {r.capacity}</span>
            </div>

            <div className="sf-row" style={{ gap: 6 }}>
              <StatusPill tone="neutral">{r.blockedSeats} blocked</StatusPill>
              <StatusPill tone="warning">{r.reservedSeats} reserved</StatusPill>
              <StatusPill tone="success">{r.accessibleSeats} accessible</StatusPill>
            </div>

            <div className="sf-between" style={{ marginTop: 4 }}>
              <Button size="sm" variant="primary" icon={<IconEdit size={14} />} onClick={() => navigate(`/rooms/${r.id}`)}>
                Edit seat map
              </Button>
              {isAdmin && !r.inUse && (
                <Button size="sm" variant="ghost" aria-label={`Delete ${r.name}`} onClick={() => handleDelete(r)}>
                  <IconTrash size={14} />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Drawer open={drawerOpen} title="Add examination room" onClose={() => setDrawerOpen(false)}>
        <form onSubmit={handleCreate} className="sf-stack">
          <FormField label="Room name" htmlFor="rm-name" required>
            <input id="rm-name" className="sf-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Hall D-402" />
          </FormField>
          <FormField label="Building" htmlFor="rm-bld" required>
            <input id="rm-bld" className="sf-input" required value={building} onChange={(e) => setBuilding(e.target.value)} placeholder="Annex Block" />
          </FormField>
          <div className="sf-grid-2">
            <FormField label="Rows (1–50)" htmlFor="rm-rows" required>
              <input id="rm-rows" type="number" min={1} max={50} className="sf-input" value={rows} onChange={(e) => setRows(Number(e.target.value))} />
            </FormField>
            <FormField label="Columns (1–50)" htmlFor="rm-cols" required>
              <input id="rm-cols" type="number" min={1} max={50} className="sf-input" value={cols} onChange={(e) => setCols(Number(e.target.value))} />
            </FormField>
          </div>
          <div className="muted tabular" style={{ fontSize: 12.5 }}>Total capacity: {rows * cols} seats</div>
          <Button type="submit" variant="primary">Create room</Button>
        </form>
      </Drawer>
    </div>
  );
}
