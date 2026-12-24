import { canonicalizeRosterSnapshot, canonicalJson, cmpCodePoint, sha256Hex } from './canonical';
import { ENGINE_VERSION, VALIDATOR_VERSION } from './engine';
import type {
  EngineRosterDuty,
  EngineRosterShortfall,
  EngineRosterStats,
  RosterEngineOutput,
  RosterSnapshot,
} from './types';

function isoToMs(iso: string): number {
  return Date.parse(iso);
}

function conflictsWithWindow(
  startMs: number,
  endMs: number,
  otherStartMs: number,
  otherEndMs: number,
  minGapMs: number
): boolean {
  if (startMs < otherEndMs && otherStartMs < endMs) return true;
  if (minGapMs > 0) {
    const gap = startMs >= otherEndMs ? startMs - otherEndMs : otherStartMs - endMs;
    if (gap < minGapMs) return true;
  }
  return false;
}

export function generateRoster(rawSnapshot: RosterSnapshot): RosterEngineOutput {
  const snapshot = canonicalizeRosterSnapshot(rawSnapshot);
  const snapshotHash = sha256Hex(canonicalJson(snapshot));

  const sessStartMs = isoToMs(snapshot.session.startsAt);
  const sessEndMs = isoToMs(snapshot.session.endsAt);
  const sessionDay = snapshot.session.startsAt.slice(0, 10);
  const minGapMs = Math.max(0, snapshot.policy.minDutyGapMinutes) * 60_000;
  const spi = Math.max(1, snapshot.policy.seatsPerInvigilator);

  const duties: EngineRosterDuty[] = [];
  const shortfalls: EngineRosterShortfall[] = [];

  const workload = new Map<string, number>();
  const dayCount = new Map<string, number>();
  const busyWindows = new Map<string, Array<{ startMs: number; endMs: number }>>();

  for (const inv of snapshot.invigilators) {
    workload.set(inv.userId, 0);
    dayCount.set(
      inv.userId,
      inv.existingDuties.filter((d) => d.startsAt.slice(0, 10) === sessionDay).length
    );
    busyWindows.set(
      inv.userId,
      inv.existingDuties.map((d) => ({ startMs: isoToMs(d.startsAt), endMs: isoToMs(d.endsAt) }))
    );
  }

  for (const room of snapshot.rooms) {
    if (room.occupiedCount <= 0) continue;
    const required = Math.max(1, Math.ceil(room.occupiedCount / spi));
    let assigned = 0;

    for (let slot = 0; slot < required; slot++) {
      const eligible = snapshot.invigilators
        .filter((inv) => {
          const covered = inv.availability.some(
            (w) => isoToMs(w.startsAt) <= sessStartMs && isoToMs(w.endsAt) >= sessEndMs
          );
          if (!covered) return false;
          if ((dayCount.get(inv.userId) ?? 0) >= snapshot.policy.maxDutiesPerDay) return false;
          const windows = busyWindows.get(inv.userId) ?? [];
          return !windows.some((w) => conflictsWithWindow(sessStartMs, sessEndMs, w.startMs, w.endMs, minGapMs));
        })
        .sort((a, b) => {
          const wa = dayCount.get(a.userId) ?? 0;
          const wb = dayCount.get(b.userId) ?? 0;
          if (wa !== wb) return wa - wb;
          return cmpCodePoint(a.userId, b.userId);
        });

      const pick = eligible[0];
      if (!pick) break;

      duties.push({
        invigilatorId: pick.userId,
        invigilatorName: pick.userName,
        roomId: room.roomId,
        roomName: room.roomName,
        startsAt: snapshot.session.startsAt,
        endsAt: snapshot.session.endsAt,
      });
      workload.set(pick.userId, (workload.get(pick.userId) ?? 0) + 1);
      dayCount.set(pick.userId, (dayCount.get(pick.userId) ?? 0) + 1);
      busyWindows.get(pick.userId)!.push({ startMs: sessStartMs, endMs: sessEndMs });
      assigned++;
    }

    if (assigned < required) {
      shortfalls.push({
        roomId: room.roomId,
        roomName: room.roomName,
        required,
        assigned,
        shortfall: required - assigned,
      });
    }
  }

  duties.sort((a, b) => cmpCodePoint(a.roomId, b.roomId) || cmpCodePoint(a.invigilatorId, b.invigilatorId));

  const dutyCounts = snapshot.invigilators.map((inv) => ({
    invigilatorId: inv.userId,
    invigilatorName: inv.userName,
    duties: workload.get(inv.userId) ?? 0,
  }));
  const counts = dutyCounts.map((d) => d.duties);
  const maxDuties = counts.length ? Math.max(...counts) : 0;
  const minDuties = counts.length ? Math.min(...counts) : 0;
  const stats: EngineRosterStats = {
    dutyCounts,
    maxDuties,
    minDuties,
    spread: maxDuties - minDuties,
  };

  const status = shortfalls.length === 0 ? 'SUCCEEDED' : 'INFEASIBLE';
  const outputHash = sha256Hex(canonicalJson({ status, duties, shortfalls }));

  return {
    status,
    engineVersion: ENGINE_VERSION,
    validatorVersion: VALIDATOR_VERSION,
    snapshotHash,
    outputHash,
    duties,
    shortfalls,
    stats,
  };
}
