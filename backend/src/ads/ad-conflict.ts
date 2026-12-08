import { TimeSlotWindow } from '../playlists/schedule-resolver';

export interface PlacementCandidate {
  id?: string;
  targetType: string;
  targetId?: string | null;
  layoutId?: string | null;
  zoneId?: string | null;
  startDate: string;
  endDate: string;
  daysOfWeek: number[];
  timeSlots: TimeSlotWindow[];
  priority: number;
}

export interface AdConflict {
  existingId: string;
  reason: string;
}

function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

function daysOverlap(aDays: number[], bDays: number[]): boolean {
  if (!aDays?.length || !bDays?.length) return true;
  return aDays.some(d => bDays.includes(d));
}

function slotsOverlap(aSlots: TimeSlotWindow[], bSlots: TimeSlotWindow[]): boolean {
  if (!aSlots?.length || !bSlots?.length) return true;
  for (const a of aSlots) {
    const aS = toMin(a.start);
    const aE = toMin(a.end);
    for (const b of bSlots) {
      const bS = toMin(b.start);
      const bE = toMin(b.end);
      if (aS < bE && bS < aE) return true;
    }
  }
  return false;
}

function targetsOverlap(a: PlacementCandidate, b: PlacementCandidate): boolean {
  if (a.targetType === 'ALL' || b.targetType === 'ALL') return true;
  if (a.targetType === b.targetType && a.targetId === b.targetId) return true;
  if (a.targetType !== b.targetType) return true; // GROUP vs SCREEN could overlap
  return false;
}

function zonesOverlap(a: PlacementCandidate, b: PlacementCandidate): boolean {
  if (a.layoutId && b.layoutId && a.layoutId !== b.layoutId) return false;
  if (!a.zoneId || !b.zoneId) return true;
  return a.zoneId === b.zoneId;
}

export function detectAdConflicts(
  candidate: PlacementCandidate,
  existing: PlacementCandidate[],
): AdConflict[] {
  const conflicts: AdConflict[] = [];
  for (const item of existing) {
    if (candidate.id && item.id === candidate.id) continue;
    if (!targetsOverlap(candidate, item)) continue;
    if (!zonesOverlap(candidate, item)) continue;
    if (!datesOverlap(candidate.startDate, candidate.endDate, item.startDate, item.endDate)) continue;
    if (!daysOverlap(candidate.daysOfWeek, item.daysOfWeek)) continue;
    if (!slotsOverlap(candidate.timeSlots, item.timeSlots)) continue;

    conflicts.push({
      existingId: item.id || 'unknown',
      reason: `Overlaps with placement ${item.id} (${item.startDate}..${item.endDate}, priority ${item.priority})`,
    });
  }
  return conflicts;
}
