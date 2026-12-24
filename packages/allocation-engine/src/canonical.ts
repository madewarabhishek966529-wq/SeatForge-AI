import { createHash } from 'node:crypto';
import type { AllocationSnapshot, RosterSnapshot } from './types';

/** Strict UTF-16 code unit ordering per RFC 8785 (never localeCompare). */
export function cmpCodePoint(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function normalizeValue(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value.normalize('NFC');
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error(`Non-finite number in canonical JSON: ${value}`);
    }
    return Object.is(value, -0) ? 0 : value;
  }
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort(cmpCodePoint);
    for (const k of keys) {
      out[k] = normalizeValue((value as Record<string, unknown>)[k]);
    }
    return out;
  }
  throw new Error(`Unsupported canonical JSON type: ${typeof value}`);
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalizeValue(value));
}

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export function canonicalizeAllocationSnapshot(raw: AllocationSnapshot): AllocationSnapshot {
  return {
    schemaVersion: raw.schemaVersion,
    session: {
      id: raw.session.id.normalize('NFC'),
      startsAt: raw.session.startsAt.normalize('NFC'),
      endsAt: raw.session.endsAt.normalize('NFC'),
    },
    policy: {
      separationRadius: Math.trunc(raw.policy.separationRadius),
      seatsPerInvigilator: Math.trunc(raw.policy.seatsPerInvigilator),
      maxDutiesPerDay: Math.trunc(raw.policy.maxDutiesPerDay),
      minDutyGapMinutes: Math.trunc(raw.policy.minDutyGapMinutes),
      occupancyBalanceTolerancePct: Math.trunc(raw.policy.occupancyBalanceTolerancePct),
    },
    subjects: [...raw.subjects]
      .map((s) => ({
        code: s.code.normalize('NFC'),
        durationMinutes: Math.trunc(s.durationMinutes),
      }))
      .sort((a, b) => cmpCodePoint(a.code, b.code)),
    candidates: [...raw.candidates]
      .map((c) => ({
        candidateId: c.candidateId.normalize('NFC'),
        subjectCode: c.subjectCode.normalize('NFC'),
        group: c.group === null || c.group === undefined ? null : c.group.normalize('NFC'),
        accessibilityNeeds: Boolean(c.accessibilityNeeds),
      }))
      .sort((a, b) => cmpCodePoint(a.candidateId, b.candidateId)),
    rooms: [...raw.rooms]
      .map((r) => ({
        id: r.id.normalize('NFC'),
        name: r.name.normalize('NFC'),
        rows: Math.trunc(r.rows),
        columns: Math.trunc(r.columns),
        seats: [...r.seats]
          .filter((s) => s.state !== 'USABLE')
          .map((s) => ({
            row: Math.trunc(s.row),
            column: Math.trunc(s.column),
            state: s.state,
          }))
          .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.column - b.column)),
      }))
      .sort((a, b) => cmpCodePoint(a.id, b.id)),
    config: {
      subjectRooms: [...raw.config.subjectRooms]
        .map((sr) => ({
          subjectCode: sr.subjectCode.normalize('NFC'),
          roomIds: [...sr.roomIds].map((id) => id.normalize('NFC')).sort(cmpCodePoint),
        }))
        .sort((a, b) => cmpCodePoint(a.subjectCode, b.subjectCode)),
      rules: [...raw.config.rules]
        .map((rule) => ({
          id: rule.id.normalize('NFC'),
          type: rule.type,
          severity: rule.severity,
          radius: Math.trunc(rule.radius),
          candidateIdA: rule.candidateIdA ? rule.candidateIdA.normalize('NFC') : null,
          candidateIdB: rule.candidateIdB ? rule.candidateIdB.normalize('NFC') : null,
        }))
        .sort((a, b) => cmpCodePoint(a.id, b.id)),
      weights: {
        spreadGroup: Math.trunc(raw.config.weights.spreadGroup),
        spreadSubject: Math.trunc(raw.config.weights.spreadSubject),
        balanceOccupancy: Math.trunc(raw.config.weights.balanceOccupancy),
        minimiseUnusedCapacity: Math.trunc(raw.config.weights.minimiseUnusedCapacity),
        accessiblePreference: Math.trunc(raw.config.weights.accessiblePreference),
        invigilatorBalance: Math.trunc(raw.config.weights.invigilatorBalance),
      },
    },
  };
}

export function canonicalizeRosterSnapshot(raw: RosterSnapshot): RosterSnapshot {
  return {
    schemaVersion: raw.schemaVersion,
    session: {
      id: raw.session.id.normalize('NFC'),
      startsAt: raw.session.startsAt.normalize('NFC'),
      endsAt: raw.session.endsAt.normalize('NFC'),
    },
    allocationOutputHash: raw.allocationOutputHash.normalize('NFC'),
    policy: {
      seatsPerInvigilator: Math.trunc(raw.policy.seatsPerInvigilator),
      maxDutiesPerDay: Math.trunc(raw.policy.maxDutiesPerDay),
      minDutyGapMinutes: Math.trunc(raw.policy.minDutyGapMinutes),
    },
    rooms: [...raw.rooms]
      .map((r) => ({
        roomId: r.roomId.normalize('NFC'),
        roomName: r.roomName.normalize('NFC'),
        occupiedCount: Math.trunc(r.occupiedCount),
      }))
      .sort((a, b) => cmpCodePoint(a.roomId, b.roomId)),
    invigilators: [...raw.invigilators]
      .map((i) => ({
        userId: i.userId.normalize('NFC'),
        userName: i.userName.normalize('NFC'),
        availability: [...i.availability]
          .map((w) => ({ startsAt: w.startsAt.normalize('NFC'), endsAt: w.endsAt.normalize('NFC') }))
          .sort((a, b) => cmpCodePoint(a.startsAt, b.startsAt) || cmpCodePoint(a.endsAt, b.endsAt)),
        existingDuties: [...i.existingDuties]
          .map((d) => ({ startsAt: d.startsAt.normalize('NFC'), endsAt: d.endsAt.normalize('NFC') }))
          .sort((a, b) => cmpCodePoint(a.startsAt, b.startsAt) || cmpCodePoint(a.endsAt, b.endsAt)),
      }))
      .sort((a, b) => cmpCodePoint(a.userId, b.userId)),
  };
}

export function computeAllocationSnapshotHash(snapshot: AllocationSnapshot): string {
  return sha256Hex(canonicalJson(canonicalizeAllocationSnapshot(snapshot)));
}

export function computeRosterSnapshotHash(snapshot: RosterSnapshot): string {
  return sha256Hex(canonicalJson(canonicalizeRosterSnapshot(snapshot)));
}
