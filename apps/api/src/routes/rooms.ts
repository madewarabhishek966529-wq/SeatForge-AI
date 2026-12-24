import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { LIMITS, type Room, type SeatOverride, type SeatState } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import { DEFAULT_INSTITUTION_ID } from '../db/seed';
import type { createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { AppError, asyncHandler, nowIsoUtc, parsePage } from '../platform/errors';
import { sanitizeText } from '../platform/security';

const VALID_OVERRIDES = new Set<string>(['BLOCKED', 'RESERVED', 'ACCESSIBLE']);

function mapRoom(db: Db, r: any): Room {
  const overrides = db
    .prepare('SELECT state, COUNT(*) as c FROM seat_overrides WHERE room_id = ? GROUP BY state')
    .all(r.id) as Array<{ state: string; c: number }>;
  const counts: Record<string, number> = {};
  for (const o of overrides) counts[o.state] = o.c;
  const capacity = r.rows_count * r.cols_count;
  const blockedSeats = counts.BLOCKED ?? 0;
  const reservedSeats = counts.RESERVED ?? 0;
  const accessibleSeats = counts.ACCESSIBLE ?? 0;
  const usableSeats = capacity - blockedSeats - reservedSeats;

  const inPublished = (
    db.prepare('SELECT COUNT(*) as c FROM plan_version_rooms WHERE room_id = ?').get(r.id) as { c: number }
  ).c;
  const configs = db.prepare('SELECT subject_rooms_json FROM allocation_configs').all() as Array<{ subject_rooms_json: string }>;
  const inConfig = configs.some((c) => c.subject_rooms_json.includes(r.id));

  return {
    id: r.id,
    name: r.name,
    building: r.building,
    rows: r.rows_count,
    columns: r.cols_count,
    capacity,
    usableSeats,
    blockedSeats,
    reservedSeats,
    accessibleSeats,
    inUse: inPublished > 0 || inConfig,
    version: r.version,
    seatMapVersion: r.seat_map_version,
  };
}

export function createRoomsRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  router.get(
    '/rooms',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const search = sanitizeText(req.query.search, 100).toLowerCase();
      const where = search ? '(LOWER(name) LIKE ? OR LOWER(building) LIKE ?)' : '1=1';
      const params = search ? [`%${search}%`, `%${search}%`] : [];
      const total = (db.prepare(`SELECT COUNT(*) as c FROM rooms WHERE ${where}`).get(...params) as { c: number }).c;
      const rows = db
        .prepare(`SELECT * FROM rooms WHERE ${where} ORDER BY building ASC, name ASC LIMIT ? OFFSET ?`)
        .all(...params, pageSize, offset);
      res.json({ items: rows.map((r) => mapRoom(db, r)), page, pageSize, total });
    })
  );

  router.post(
    '/rooms',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const name = sanitizeText(req.body?.name, 100);
      const building = sanitizeText(req.body?.building, 100);
      const rows = Math.trunc(Number(req.body?.rows));
      const columns = Math.trunc(Number(req.body?.columns));
      if (!name || !building || rows < 1 || rows > LIMITS.SEAT_GRID_MAX || columns < 1 || columns > LIMITS.SEAT_GRID_MAX) {
        throw new AppError(
          'VALIDATION_FAILED',
          `Room name, building, and dimensions (1-${LIMITS.SEAT_GRID_MAX}) are required.`
        );
      }
      const dup = db
        .prepare('SELECT id FROM rooms WHERE institution_id = ? AND building = ? AND name = ?')
        .get(DEFAULT_INSTITUTION_ID, building, name);
      if (dup) throw new AppError('ROOM_DUPLICATE', `Room "${name}" already exists in ${building}.`);

      const id = randomUUID();
      const now = nowIsoUtc();
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO rooms (id, institution_id, name, building, rows_count, cols_count, version, seat_map_version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`
        ).run(id, DEFAULT_INSTITUTION_ID, name, building, rows, columns, now, now);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'room.create',
          entityType: 'room',
          entityId: id,
          requestId: String(res.locals.requestId ?? ''),
          after: { name, building, rows, columns },
        });
      });
      tx();
      res.status(201).json(mapRoom(db, db.prepare('SELECT * FROM rooms WHERE id = ?').get(id)));
    })
  );

  router.get(
    '/rooms/:roomId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const row = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.roomId);
      if (!row) throw new AppError('NOT_FOUND', 'Room not found.');
      res.json(mapRoom(db, row));
    })
  );

  router.patch(
    '/rooms/:roomId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const existing = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.roomId) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'Room not found.');

      const name = req.body?.name !== undefined ? sanitizeText(req.body.name, 100) : existing.name;
      const building = req.body?.building !== undefined ? sanitizeText(req.body.building, 100) : existing.building;
      const rows = req.body?.rows !== undefined ? Math.trunc(Number(req.body.rows)) : existing.rows_count;
      const columns = req.body?.columns !== undefined ? Math.trunc(Number(req.body.columns)) : existing.cols_count;
      if (!name || !building || rows < 1 || rows > LIMITS.SEAT_GRID_MAX || columns < 1 || columns > LIMITS.SEAT_GRID_MAX) {
        throw new AppError('VALIDATION_FAILED', 'Invalid room properties.');
      }

      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE rooms SET name = ?, building = ?, rows_count = ?, cols_count = ?, version = version + 1, seat_map_version = seat_map_version + 1, updated_at = ?
           WHERE id = ?`
        ).run(name, building, rows, columns, nowIsoUtc(), existing.id);
        // Remove out-of-bounds seat overrides if shrunk
        db.prepare('DELETE FROM seat_overrides WHERE room_id = ? AND (row_index >= ? OR col_index >= ?)').run(
          existing.id,
          rows,
          columns
        );
        bumpSessionsReferencingRoom(db, existing.id);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'room.update',
          entityType: 'room',
          entityId: existing.id,
          requestId: String(res.locals.requestId ?? ''),
          before: { name: existing.name, building: existing.building, rows: existing.rows_count, columns: existing.cols_count },
          after: { name, building, rows, columns },
        });
      });
      tx();
      res.json(mapRoom(db, db.prepare('SELECT * FROM rooms WHERE id = ?').get(existing.id)));
    })
  );

  router.delete(
    '/rooms/:roomId',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR'),
    asyncHandler((req, res) => {
      const existing = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.roomId) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'Room not found.');
      const mapped = mapRoom(db, existing);
      if (mapped.inUse) {
        throw new AppError('ROOM_IN_USE', 'This room is referenced by a published plan or active allocation config.');
      }
      db.prepare('DELETE FROM rooms WHERE id = ?').run(existing.id);
      writeAudit(db, {
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'room.delete',
        entityType: 'room',
        entityId: existing.id,
        requestId: String(res.locals.requestId ?? ''),
      });
      res.status(204).end();
    })
  );

  router.get(
    '/rooms/:roomId/seat-map',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.roomId) as any;
      if (!room) throw new AppError('NOT_FOUND', 'Room not found.');
      const rows = db
        .prepare('SELECT row_index, col_index, state, reserved_reason FROM seat_overrides WHERE room_id = ? ORDER BY row_index, col_index')
        .all(room.id) as Array<{ row_index: number; col_index: number; state: SeatState; reserved_reason: string | null }>;
      const seats: SeatOverride[] = rows.map((r) => ({
        row: r.row_index,
        column: r.col_index,
        state: r.state,
        reservedReason: r.reserved_reason,
      }));
      const blockedOrRes = seats.filter((s) => s.state === 'BLOCKED' || s.state === 'RESERVED').length;
      const usableCount = room.rows_count * room.cols_count - blockedOrRes;
      res.setHeader('ETag', `W/"${room.seat_map_version}"`);
      res.json({
        roomId: room.id,
        rows: room.rows_count,
        columns: room.cols_count,
        seats,
        usableCount,
        version: room.seat_map_version,
      });
    })
  );

  router.put(
    '/rooms/:roomId/seat-map',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.roomId) as any;
      if (!room) throw new AppError('NOT_FOUND', 'Room not found.');

      const incoming = req.body?.seats;
      if (!Array.isArray(incoming)) {
        throw new AppError('VALIDATION_FAILED', 'seats array is required.');
      }

      const seen = new Set<string>();
      const cleaned: Array<{ row: number; col: number; state: string; reason: string | null }> = [];
      let blockedOrRes = 0;

      for (const s of incoming) {
        const row = Math.trunc(Number(s?.row));
        const col = Math.trunc(Number(s?.column));
        const state = String(s?.state ?? 'USABLE');
        if (row < 0 || row >= room.rows_count || col < 0 || col >= room.cols_count) {
          throw new AppError('VALIDATION_FAILED', `Seat (${row},${col}) is outside room dimensions.`);
        }
        const key = `${row}:${col}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (state === 'USABLE') continue;
        if (!VALID_OVERRIDES.has(state)) {
          throw new AppError('VALIDATION_FAILED', `Invalid seat state: ${state}`);
        }
        if (state === 'BLOCKED' || state === 'RESERVED') blockedOrRes++;
        cleaned.push({
          row,
          col,
          state,
          reason: state === 'RESERVED' ? sanitizeText(s?.reservedReason, 120) || 'Reserved' : null,
        });
      }

      const totalSeats = room.rows_count * room.cols_count;
      const usableCount = totalSeats - blockedOrRes;
      if (usableCount <= 0) {
        throw new AppError('VALIDATION_FAILED', 'A room must retain at least 1 usable seat.');
      }

      const tx = db.transaction(() => {
        db.prepare('DELETE FROM seat_overrides WHERE room_id = ?').run(room.id);
        const ins = db.prepare(
          'INSERT INTO seat_overrides (room_id, row_index, col_index, state, reserved_reason) VALUES (?, ?, ?, ?, ?)'
        );
        for (const s of cleaned) ins.run(room.id, s.row, s.col, s.state, s.reason);
        db.prepare('UPDATE rooms SET seat_map_version = seat_map_version + 1, updated_at = ? WHERE id = ?').run(
          nowIsoUtc(),
          room.id
        );
        bumpSessionsReferencingRoom(db, room.id);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'seat_map.update',
          entityType: 'room',
          entityId: room.id,
          requestId: String(res.locals.requestId ?? ''),
          after: { overrides: cleaned.length, usableCount },
        });
      });
      tx();

      const updated = db.prepare('SELECT seat_map_version FROM rooms WHERE id = ?').get(room.id) as { seat_map_version: number };
      res.json({
        roomId: room.id,
        rows: room.rows_count,
        columns: room.cols_count,
        seats: cleaned.map((s) => ({ row: s.row, column: s.col, state: s.state as SeatState, reservedReason: s.reason })),
        usableCount,
        version: updated.seat_map_version,
      });
    })
  );

  return router;
}

function bumpSessionsReferencingRoom(db: Db, roomId: string): void {
  const configs = db.prepare('SELECT session_id, subject_rooms_json FROM allocation_configs').all() as Array<{
    session_id: string;
    subject_rooms_json: string;
  }>;
  const upd = db.prepare(
    `UPDATE exam_sessions SET allocation_input_revision = allocation_input_revision + 1, updated_at = ?
     WHERE id = ? AND status != 'ARCHIVED'`
  );
  const now = nowIsoUtc();
  for (const cfg of configs) {
    if (cfg.subject_rooms_json.includes(roomId)) {
      upd.run(now, cfg.session_id);
    }
  }
}
