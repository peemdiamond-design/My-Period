/**
 * Family-mode push notes, pure (used by scripts/notify.ts). Titles start with "[บ้าน]" so they never
 * read like a couple notification. Details follow the recipient's "details" switch (see render()).
 * Anonymous suggestions never name anyone.
 */
import { shortThai } from '../../lib/dates';
import { readEntry } from '../mood/moods';
import type { Note } from '../notify/events';
import { choreFor, nextOccurrence, type ImportantDate, type Rotate } from './model';
import { daysLeft } from './pantry';

export type FamInfo = { id: string; name: string; members: string[]; names: Record<string, string>; status: string };
const live = (f: FamInfo) => f.status === 'active' && f.members.length > 1;
const nm = (f: FamInfo, u: string) => f.names[u] || 'คนในบ้าน';
const tagOf = (f: FamInfo) => `[${f.name || 'บ้าน'}]`;
const toAll = (f: FamInfo, except: string | null, n: Omit<Note, 'to'>): Note[] => f.members.filter((m) => m !== except).map((to) => ({ ...n, to }));

type EventLike = { id: string; title: string; date: string; start: string; by: string; rsvp: Record<string, string>; createdAt: number; rsvpAt?: number };

/** New event → everyone else; RSVP changed → the creator. */
export function eventNotes(e: EventLike, f: FamInfo, since: number, now: number): Note[] {
  if (!live(f) || !f.members.includes(e.by)) return [];
  const url = `/f/${f.id}/events`, detail = `${e.title} · ${shortThai(e.date)} ${e.start}`;
  if (e.createdAt > since && e.createdAt <= now) return toAll(f, e.by, { kind: 'fEvents', url, tag: `fev-${e.id}`, title: `${tagOf(f)} ${nm(f, e.by)}ชวนทั้งบ้าน`, detail });
  if (e.rsvpAt && e.rsvpAt > since && e.rsvpAt <= now) {
    const yes = Object.values(e.rsvp).filter((r) => r === 'yes').length;
    return [{ to: e.by, kind: 'fEvents', url, tag: `fev-${e.id}`, title: `${tagOf(f)} มีคนตอบนัด · ไป ${yes} คน`, detail }];
  }
  return [];
}

/** The evening before: everyone who hasn't said "ไม่ไป". */
export function eventReminderNotes(e: EventLike, f: FamInfo, tomorrowKey: string): Note[] {
  if (!live(f) || e.date !== tomorrowKey) return [];
  return f.members.filter((m) => e.rsvp[m] !== 'no').map((to) => ({
    to, kind: 'fEvents' as const, url: `/f/${f.id}/events`, tag: `fev-${e.id}`,
    title: `${tagOf(f)} พรุ่งนี้มีนัดของบ้าน${e.rsvp[to] ? '' : ' (ยังไม่ได้ตอบ)'}`, detail: `${e.title} · ${e.start}`,
  }));
}

type ChoreLike = { id: string; title: string; assignees: string[]; rotate: Rotate; startKey: string; doneLog: Record<string, string>; by: string };

/** Morning list: each person's chores for today in one note. */
export function choreMorningNotes(chores: ChoreLike[], f: FamInfo, todayKey: string): Note[] {
  if (!f.members.length || f.status !== 'active') return [];
  const per = new Map<string, string[]>();
  for (const c of chores) {
    if (c.doneLog[todayKey]) continue;
    for (const u of choreFor(c, todayKey)) if (f.members.includes(u)) per.set(u, [...(per.get(u) ?? []), c.title]);
  }
  return [...per].map(([to, titles]) => ({ to, kind: 'fChores' as const, url: `/f/${f.id}/chores`, tag: `fchores-${f.id}`, title: `${tagOf(f)} วันนี้มีงานบ้าน ${titles.length} อย่าง`, detail: titles.join(', ') }));
}

/** Chore created or changed by someone → the people it's for (except whoever changed it). */
export function choreAssignedNotes(c: ChoreLike & { updatedAt: number }, f: FamInfo, since: number, now: number, todayKey: string): Note[] {
  if (!live(f) || c.updatedAt <= since || c.updatedAt > now) return [];
  const who = c.rotate === 'none' ? c.assignees : choreFor(c, todayKey);
  return who.filter((u) => u !== c.by && f.members.includes(u)).map((to) => ({ to, kind: 'fChores' as const, url: `/f/${f.id}/chores`, tag: `fchore-${c.id}`, title: `${tagOf(f)} ${nm(f, c.by)}ฝากงานบ้าน`, detail: c.title }));
}

export function shopPingNotes(p: { by: string }, f: FamInfo, openItems: number): Note[] {
  if (!live(f) || !f.members.includes(p.by)) return [];
  return toAll(f, p.by, { kind: 'fShopping', url: `/f/${f.id}/shopping`, tag: `fshop-${f.id}`, title: `${tagOf(f)} ${nm(f, p.by)}ถามว่าใครผ่านร้านบ้าง`, detail: `มีของต้องซื้อ ${openItems} อย่าง` });
}

/** Arrived/left changes inside the window → everyone else. */
export function presenceNotes(f: FamInfo & { presence?: Record<string, { s: string; at: number }> }, since: number, now: number): Note[] {
  if (!live(f)) return [];
  return f.members.flatMap((u) => {
    const p = f.presence?.[u];
    if (!p || p.at <= since || p.at > now) return [];
    return toAll(f, u, { kind: 'fPresence', url: `/f/${f.id}`, tag: `fpres-${u}`, title: `${tagOf(f)} ${nm(f, u)}${p.s === 'home' ? 'ถึงบ้านแล้ว 🏠' : 'ออกจากบ้านแล้ว 👋'}` });
  });
}

/** Mood changes in a family → everyone else (uses the couple "mood" switch). */
export function familyMoodNotes(f: FamInfo & { moods?: Record<string, unknown> }, since: number, now: number): Note[] {
  if (!live(f)) return [];
  return f.members.flatMap((u) => {
    const e = readEntry(f.moods?.[u]);
    if (!e || e.at <= since || e.at > now) return [];
    return toAll(f, u, { kind: 'mood', url: `/f/${f.id}`, tag: `fmood-${f.id}-${u}`, title: `${tagOf(f)} ${nm(f, u)}รู้สึก${e.def.th} ${e.e}`, ...(e.note ? { detail: e.note } : {}) });
  });
}

/** 3 days before and on the day → everyone. */
export function dateNotes(d: ImportantDate, f: FamInfo, todayKey: string): Note[] {
  if (f.status !== 'active') return [];
  const n = nextOccurrence(d, todayKey);
  if (n.days !== 3 && n.days !== 0) return [];
  return toAll(f, null, { kind: 'fDates', url: `/f/${f.id}/board`, tag: `fdate-${d.id}`, title: `${tagOf(f)} ${n.days === 0 ? 'วันนี้' : 'อีก 3 วัน'}${d.title}${n.days === 0 ? ' 🎉' : ''}` });
}

/** New rule to vote on → everyone else; rule became active → everyone. */
export function ruleNotes(r: { id: string; text: string; by: string; votes: string[]; status: string; updatedAt: number }, f: FamInfo, since: number, now: number): Note[] {
  if (!live(f) || r.updatedAt <= since || r.updatedAt > now) return [];
  const url = `/f/${f.id}/board`;
  if (r.status === 'proposed' && r.votes.length === 1) return toAll(f, r.by, { kind: 'fBoard', url, tag: `frule-${r.id}`, title: `${tagOf(f)} ${nm(f, r.by)}เสนอกติกาบ้าน`, detail: r.text });
  if (r.status === 'active') return toAll(f, null, { kind: 'fBoard', url, tag: `frule-${r.id}`, title: `${tagOf(f)} กติกาบ้านใหม่ใช้แล้ว`, detail: r.text });
  return [];
}

/** Delivered suggestion → everyone except its author. Anonymous ones go to everyone and name no one. */
export function suggestionNotes(s: { author?: string }, f: FamInfo): Note[] {
  if (!live(f)) return [];
  return toAll(f, s.author ?? null, { kind: 'fBoard', url: `/f/${f.id}/board`, tag: `fsug-${f.id}`, title: `${tagOf(f)} มีข้อเสนอใหม่ถึงทั้งบ้าน` });
}

export function familyThanksNote(t: { from: string; to: string; text: string }, f: FamInfo): Note | null {
  if (!live(f) || !f.members.includes(t.from) || !f.members.includes(t.to)) return null;
  return { to: t.to, kind: 'fBoard', url: `/f/${f.id}/board`, tag: `fthanks-${f.id}`, title: `${tagOf(f)} ${nm(f, t.from)}ขอบคุณคุณ 💛`, detail: t.text };
}

/**
 * The evening before a member's exam → the family's admins (not the student), only if the student
 * turned on exam sharing for this family. Private exam titles stay hidden.
 */
export function familyExamNotes(item: { owner: string; title: string; private: boolean; examId?: string; date: string },
  f: FamInfo & { roles?: Record<string, string>; examShare?: Record<string, boolean> }, tomorrowKey: string): Note[] {
  if (!item.examId || item.date !== tomorrowKey || f.status !== 'active' || !f.members.includes(item.owner) || !f.examShare?.[item.owner]) return [];
  return f.members.filter((m) => m !== item.owner && f.roles?.[m] === 'admin').map((to) => ({
    to, kind: 'fEvents' as const, url: `/f/${f.id}/calendar`, tag: `fexam-${item.examId}-${f.id}`,
    title: `${tagOf(f)} พรุ่งนี้${nm(f, item.owner)}มีสอบ`, ...(!item.private && item.title ? { detail: item.title } : {}),
  }));
}

/**
 * Morning: things in the house that expire today or tomorrow (or already did), one note per adult.
 * Kids don't get it. Works for a one-person house too.
 */
export function pantryMorningNotes(items: { name: string; qty: number; expiry?: string }[], f: FamInfo & { roles?: Record<string, string> }, todayKey: string): Note[] {
  if (f.status !== 'active') return [];
  const due = items.filter((i) => i.qty > 0 && i.expiry && daysLeft(i.expiry, todayKey) <= 1 && daysLeft(i.expiry, todayKey) >= -2)
    .sort((a, b) => a.expiry!.localeCompare(b.expiry!));
  if (!due.length) return [];
  const when = (e: string) => { const d = daysLeft(e, todayKey); return d < 0 ? 'หมดแล้ว' : d === 0 ? 'วันนี้' : 'พรุ่งนี้'; };
  const detail = due.slice(0, 6).map((i) => `${i.name} (${when(i.expiry!)})`).join(', ') + (due.length > 6 ? ` และอีก ${due.length - 6} อย่าง` : '');
  return f.members.filter((m) => f.roles?.[m] !== 'child').map((to) => ({
    to, kind: 'fPantry' as const, url: `/f/${f.id}/shopping?tab=pantry`, tag: `fpantry-${f.id}`,
    title: `${tagOf(f)} ของใกล้หมดอายุ ${due.length} อย่าง`, detail,
  }));
}
