import { ENGINE_VERSION } from './engine';
import { RosterDutySlot, RosterInvigilator, RosterOutput } from './types';

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return new Date(aStart).getTime() < new Date(bEnd).getTime() &&
         new Date(bStart).getTime() < new Date(aEnd).getTime();
}

export function generateRoster(invigilators: RosterInvigilator[], slots: RosterDutySlot[]): RosterOutput {
  const orderedSlots = [...slots].sort((a, b) => a.slotId.localeCompare(b.slotId));
  const workload = new Map<string, number>();
  const assignedRanges = new Map<string, Array<{ startIso: string; endIso: string }>>();
  invigilators.forEach((i) => {
    workload.set(i.invigilatorId, 0);
    assignedRanges.set(i.invigilatorId, []);
  });

  const assignments: Array<{ slotId: string; invigilatorId: string }> = [];
  const unassigned: Array<{ slotId: string; reason: string }> = [];

  for (const slot of orderedSlots) {
    const eligible = invigilators
      .filter((inv) => {
        if (!inv.availableSessionIds.includes(slot.sessionId)) return false;
        if ((workload.get(inv.invigilatorId) ?? 0) >= inv.maxDuties) return false;
        const ranges = assignedRanges.get(inv.invigilatorId) ?? [];
        return !ranges.some((r) => overlaps(r.startIso, r.endIso, slot.startIso, slot.endIso));
      })
      .sort((a, b) => {
        const diff = (workload.get(a.invigilatorId) ?? 0) - (workload.get(b.invigilatorId) ?? 0);
        return diff !== 0 ? diff : a.invigilatorId.localeCompare(b.invigilatorId);
      });

    if (eligible.length === 0) {
      unassigned.push({ slotId: slot.slotId, reason: 'NO_AVAILABLE_NON_OVERLAPPING_INVIGILATOR' });
      continue;
    }

    const picked = eligible[0];
    if (!picked) {
      unassigned.push({ slotId: slot.slotId, reason: 'NO_AVAILABLE_NON_OVERLAPPING_INVIGILATOR' });
      continue;
    }
    workload.set(picked.invigilatorId, (workload.get(picked.invigilatorId) ?? 0) + 1);
    assignedRanges.get(picked.invigilatorId)?.push({ startIso: slot.startIso, endIso: slot.endIso });
    assignments.push({ slotId: slot.slotId, invigilatorId: picked.invigilatorId });
  }

  return {
    engineVersion: ENGINE_VERSION,
    isFeasible: unassigned.length === 0,
    assignments,
    unassigned,
  };
}
