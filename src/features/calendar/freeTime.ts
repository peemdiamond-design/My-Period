import { addDaysKey, toMinutes } from '../../lib/dates';
import type { Occurrence } from './recurrence';

export type Slot = { startMin: number; endMin: number };
export type WakeWindow = { start: string; end: string };
export const MIN_FREE_MINUTES = 60;

/** Owner '*' means "both" (e.g. an accepted appointment). */
export function commonFree(occ: Occurrence[], members: [string, string], dateKey: string, wake: WakeWindow, minMinutes = MIN_FREE_MINUTES): Slot[] {
  const ws = toMinutes(wake.start), we = toMinutes(wake.end);
  const busy = occ
    .filter((o) => o.date === dateKey && (o.owner === '*' || members.includes(o.owner)))
    .map((o) => ({ s: Math.max(o.startMin, ws), e: Math.min(o.endMin, we) }))
    .filter((b) => b.e > b.s)
    .sort((a, b) => a.s - b.s);

  const free: Slot[] = [];
  let cursor = ws;
  for (const b of busy) {
    if (b.s > cursor) free.push({ startMin: cursor, endMin: b.s });
    cursor = Math.max(cursor, b.e);
  }
  if (cursor < we) free.push({ startMin: cursor, endMin: we });
  return free.filter((f) => f.endMin - f.startMin >= minMinutes);
}

export function bestSlot(occ: Occurrence[], members: [string, string], fromKey: string, toKey: string, wake: WakeWindow): (Slot & { date: string }) | null {
  let best: (Slot & { date: string }) | null = null;
  for (let k = fromKey; k <= toKey; k = addDaysKey(k, 1)) {
    for (const s of commonFree(occ, members, k, wake)) {
      if (!best || s.endMin - s.startMin > best.endMin - best.startMin) best = { date: k, ...s };
    }
  }
  return best;
}

/** Minutes of common free time per day, for the 7-bar chart. */
export function freeMinutesByDay(occ: Occurrence[], members: [string, string], fromKey: string, days: number, wake: WakeWindow): { date: string; minutes: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDaysKey(fromKey, i);
    return { date, minutes: commonFree(occ, members, date, wake).reduce((s, f) => s + f.endMin - f.startMin, 0) };
  });
}
