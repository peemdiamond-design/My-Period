import { addDaysKey, diffDays, keyOf, parseKey } from '../../lib/dates';

export type Together = { days: number; today: string | null; next: { label: string; inDays: number; date: string } };

/** The anniversary date of `since` in `year`; 29 Feb falls on 28 Feb in non-leap years. */
function anniversaryIn(since: Date, year: number): Date {
  const lastDay = new Date(year, since.getMonth() + 1, 0).getDate();
  return new Date(year, since.getMonth(), Math.min(since.getDate(), lastDay));
}

/** Day count (the start date is day 1), today's milestone if any, and the nearest upcoming one. */
export function togetherStats(sinceKey: string, todayKey: string): Together | null {
  const since = parseKey(sinceKey), t = parseKey(todayKey);
  const days = diffDays(since, t) + 1;
  if (days < 1) return null;

  const years = t.getFullYear() - since.getFullYear();
  const annivThisYear = anniversaryIn(since, t.getFullYear());
  const isAnniv = years > 0 && keyOf(annivThisYear) === todayKey;
  const today = isAnniv ? `ครบรอบ ${years} ปี` : days % 100 === 0 ? `ครบ ${days} วัน` : null;

  const next100 = (Math.floor(days / 100) + 1) * 100;
  const in100 = next100 - days;
  const annivYear = keyOf(annivThisYear) > todayKey ? t.getFullYear() : t.getFullYear() + 1;
  const nextAnniv = anniversaryIn(since, annivYear);
  const inAnniv = diffDays(t, nextAnniv);
  const next = inAnniv <= in100
    ? { label: `ครบรอบ ${annivYear - since.getFullYear()} ปี`, inDays: inAnniv, date: keyOf(nextAnniv) }
    : { label: `ครบ ${next100} วัน`, inDays: in100, date: addDaysKey(todayKey, in100) };
  return { days, today, next };
}
