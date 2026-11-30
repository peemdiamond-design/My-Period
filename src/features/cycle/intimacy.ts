import { addDays, diffDays, keyOf, parseKey, THAI_MONTHS_SHORT } from '../../lib/dates';
import type { CycleModel, Entries, Protection } from './model';

export type IntimacyRange = '90' | '180' | 'all';
export type IntimacyStats = {
  thisMonth: number;
  last30: number;
  lastDaysAgo: number | null;
  total: number;
  inRange: number;
  fertileInRange: number;
  protection: Record<Protection, number>;
  perMonth: { label: string; value: number }[];
  /** Keys in range, newest first. */
  log: string[];
};

const pad = (n: number) => String(n).padStart(2, '0');
const monthPrefix = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** Intimacy figures for the stats page; days after `today` are ignored. */
export function intimacyStats(entries: Entries, model: CycleModel, today: Date, range: IntimacyRange): IntimacyStats {
  const tk = keyOf(today);
  const all = Object.keys(entries).filter((k) => entries[k].isSex && k <= tk).sort();
  const from = range === 'all' ? '' : keyOf(addDays(today, -(Number(range) - 1)));
  const inRange = all.filter((k) => k >= from);
  const protection: Record<Protection, number> = { protected: 0, unprotected: 0, unsure: 0 };
  inRange.forEach((k) => { protection[entries[k].sexProtection ?? 'unsure']++; });
  const last = all.at(-1);
  const perMonth = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - 5 + i, 1);
    const p = monthPrefix(d);
    return { label: THAI_MONTHS_SHORT[d.getMonth()], value: all.filter((k) => k.startsWith(p)).length };
  });
  return {
    thisMonth: all.filter((k) => k.startsWith(monthPrefix(today))).length,
    last30: all.filter((k) => k >= keyOf(addDays(today, -29))).length,
    lastDaysAgo: last ? diffDays(parseKey(last), today) : null,
    total: all.length,
    inRange: inRange.length,
    fertileInRange: inRange.filter((k) => model.fertile.has(k)).length,
    protection,
    perMonth,
    log: inRange.slice().reverse(),
  };
}
