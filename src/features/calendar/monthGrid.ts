import { addDaysKey, fromMinutes, keyOf } from '../../lib/dates';
import type { Occurrence } from './recurrence';

/** Every day shown for a month view: whole weeks, Sunday first, padded with neighbouring days. */
export function monthGridKeys(year: number, month: number): string[] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const start = addDaysKey(keyOf(first), -first.getDay());
  const total = Math.ceil((first.getDay() + days) / 7) * 7;
  return Array.from({ length: total }, (_, i) => addDaysKey(start, i));
}

export type DayMarks = { me: boolean; partner: boolean; both: boolean };

export function dayMarks(occ: Occurrence[], key: string, me: string): DayMarks {
  const day = occ.filter((o) => o.date === key);
  return {
    me: day.some((o) => o.owner === me),
    partner: day.some((o) => o.owner !== me && o.owner !== '*'),
    both: day.some((o) => o.owner === '*'),
  };
}

export const timeText = (startMin: number, endMin: number): string =>
  startMin <= 0 && endMin >= 1440 ? 'ทั้งวัน' : `${fromMinutes(startMin)}–${fromMinutes(Math.min(endMin, 1439))}`;
