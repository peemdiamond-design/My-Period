/** Family mode (บ้านเรา): pure rules shared by the app and the notifier. No Firebase here. */
import { addDaysKey, toMinutes } from '../../lib/dates';
import type { BusyItem, Occurrence } from '../calendar/recurrence';

export type Role = 'admin' | 'member' | 'child';
export const ROLE_TH: Record<Role, string> = { admin: 'ผู้ดูแลบ้าน', member: 'สมาชิก', child: 'เด็ก' };
export const MAX_MEMBERS = 8;
export const MAX_FAMILIES = 3;
export const NAME_MAX = 40;
export const INVITE_TTL_MS = 7 * 24 * 3600_000;

export type Family = {
  id: string;
  name: string;
  members: string[];
  roles: Record<string, Role>;
  names: Record<string, string>;
  photos: Record<string, string | null>;
  status: 'active' | 'ended';
  moods?: Record<string, unknown>;
  presence?: Record<string, { s: 'home' | 'out'; at: number }>;
  /** Members who let this family see their exams (and notify admins the evening before). */
  examShare?: Record<string, boolean>;
  createdBy: string;
};

export const roleOf = (f: Family, uid: string): Role => f.roles[uid] ?? 'member';
export const isAdmin = (f: Family, uid: string) => roleOf(f, uid) === 'admin';
/** Children can join in, but can't create chores, dates or rules, or invite people. */
export const canManage = (f: Family, uid: string) => roleOf(f, uid) !== 'child';

// ---------- Events with RSVP ----------
export type Rsvp = 'yes' | 'no' | 'maybe';
export const RSVP_TH: Record<Rsvp, string> = { yes: 'ไป', no: 'ไม่ไป', maybe: 'ยังไม่แน่ใจ' };
export type FamilyEvent = { id: string; title: string; date: string; start: string; end: string; place?: string; by: string; rsvp: Record<string, Rsvp>; createdAt: number; updatedAt: number };
export function rsvpCount(e: FamilyEvent, members: string[]) {
  const c = { yes: 0, no: 0, maybe: 0, none: 0 };
  for (const m of members) { const r = e.rsvp[m]; if (r) c[r]++; else c.none++; }
  return c;
}

// ---------- Chores ----------
export type Rotate = 'none' | 'daily' | 'weekly';
export const ROTATE_TH: Record<Rotate, string> = { none: 'ไม่หมุน', daily: 'หมุนทุกวัน', weekly: 'หมุนทุกสัปดาห์' };
export type Chore = { id: string; title: string; assignees: string[]; rotate: Rotate; startKey: string; doneLog: Record<string, string>; by: string; updatedAt: number };

const dayDiff = (a: string, b: string) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86_400_000);

/** Who does this chore on a day. Rotating chores go through assignees in order from startKey. */
export function choreFor(c: Pick<Chore, 'assignees' | 'rotate' | 'startKey'>, dayKey: string): string[] {
  if (!c.assignees.length) return [];
  if (c.rotate === 'none') return c.assignees;
  const steps = Math.max(0, dayDiff(c.startKey, dayKey));
  const i = Math.floor(c.rotate === 'daily' ? steps : steps / 7) % c.assignees.length;
  return [c.assignees[i]];
}
export const isDone = (c: Chore, dayKey: string) => !!c.doneLog[dayKey];
/** Chores done per person over the 7 days ending today. */
export function weekTally(chores: Chore[], todayKey: string): Record<string, number> {
  const from = addDaysKey(todayKey, -6), t: Record<string, number> = {};
  for (const c of chores) for (const [k, uid] of Object.entries(c.doneLog)) if (k >= from && k <= todayKey) t[uid] = (t[uid] ?? 0) + 1;
  return t;
}

// ---------- Important dates ----------
export type DateKind = 'birthday' | 'anniversary' | 'other';
export const DATE_KIND_TH: Record<DateKind, string> = { birthday: 'วันเกิด', anniversary: 'วันครบรอบ', other: 'วันสำคัญ' };
export type ImportantDate = { id: string; title: string; monthDay: string; year?: number; kind: DateKind; by: string };
/** Days until the next occurrence (0 = today) and the date it falls on. Feb 29 falls on Feb 28 in other years. */
export function nextOccurrence(d: ImportantDate, todayKey: string): { days: number; dateKey: string; age?: number } {
  const y = +todayKey.slice(0, 4);
  const at = (yy: number) => {
    let md = d.monthDay;
    if (md === '02-29' && !(yy % 4 === 0 && (yy % 100 !== 0 || yy % 400 === 0))) md = '02-28';
    return `${yy}-${md}`;
  };
  let key = at(y);
  if (key < todayKey) key = at(y + 1);
  const yy = +key.slice(0, 4);
  return { days: dayDiff(todayKey, key), dateKey: key, ...(d.year ? { age: yy - d.year } : {}) };
}

// ---------- House rules ----------
export type HouseRule = { id: string; text: string; by: string; votes: string[]; status: 'proposed' | 'active'; updatedAt: number };
export const votesNeeded = (memberCount: number) => Math.ceil(memberCount / 2);

// ---------- Suggestions ----------
export type Suggestion = { id: string; text: string; author?: string; deliverAt: number; createdAt: number };

// ---------- Thanks ----------
export type FamilyThanks = { id: string; from: string; to: string; text: string; createdAt: number };

// ---------- Shopping ----------
export type ShopItem = { id: string; text: string; by: string; done: boolean; doneBy?: string; createdAt: number };

// ---------- Availability across the family ----------
export type FamilySlot = { date: string; startMin: number; endMin: number; free: string[] };
const STEP = 30;

/**
 * Best times for the whole family: stretches (>= minMinutes, inside the wake window) where the same
 * set of people is free, ranked by how many are free, then by length.
 */
export function familySlots(occ: Occurrence[], members: string[], fromKey: string, toKey: string, wake: { start: string; end: string }, minMinutes = 60, limit = 5): FamilySlot[] {
  const ws = toMinutes(wake.start), we = toMinutes(wake.end), out: FamilySlot[] = [];
  for (let k = fromKey; k <= toKey; k = addDaysKey(k, 1)) {
    const day = occ.filter((o) => o.date === k);
    let cur: FamilySlot | null = null;
    for (let t = ws; t < we; t += STEP) {
      const free = members.filter((m) => !day.some((o) => (o.owner === m || o.owner === '*') && o.startMin < t + STEP && o.endMin > t));
      const sig = free.join(',');
      if (cur && cur.free.join(',') === sig) { cur.endMin = t + STEP; continue; }
      if (cur && cur.free.length && cur.endMin - cur.startMin >= minMinutes) out.push(cur);
      cur = { date: k, startMin: t, endMin: t + STEP, free };
    }
    if (cur && cur.free.length && cur.endMin - cur.startMin >= minMinutes) out.push(cur);
  }
  return out.sort((a, b) => b.free.length - a.free.length || (b.endMin - b.startMin) - (a.endMin - a.startMin) || a.date.localeCompare(b.date) || a.startMin - b.startMin).slice(0, limit);
}

export const sanitizeName = (s: string) => [...s.trim()].slice(0, NAME_MAX).join('');

/** Exams (timetable items with examId) of members who share them, between two days, soonest first. */
export function upcomingExams(items: BusyItem[], sharers: string[], fromKey: string, toKey: string): BusyItem[] {
  return items
    .filter((i) => i.examId && sharers.includes(i.owner) && i.date >= fromKey && i.date <= toKey)
    .sort((a, b) => (a.date + (a.start ?? '')).localeCompare(b.date + (b.start ?? '')));
}
