/**
 * Pure rules for who gets which phone notification, and what it says.
 * Used by scripts/notify.ts (server side). Nothing here touches Firebase.
 *
 * Privacy: titles are generic by default. Appointment and thanks details are shown only when the
 * recipient turned on "details". Complaint text and anything about the cycle are never sent.
 */
import { shortThai } from '../../lib/dates';
import type { CycleModel } from '../cycle/model';
import { readEntry } from '../mood/moods';

/** Couple kinds, then family kinds (f*). Each has its own on/off switch. */
export type Kind = 'appts' | 'us' | 'cycle' | 'mood' | 'fEvents' | 'fChores' | 'fShopping' | 'fPresence' | 'fDates' | 'fBoard' | 'fPantry';
export type Prefs = Record<Kind, boolean> & { details: boolean };
export const DEFAULT_PREFS: Prefs = {
  appts: true, us: true, cycle: false, mood: true, details: false,
  fEvents: true, fChores: true, fShopping: true, fPresence: true, fDates: true, fBoard: true, fPantry: true,
};

export type CoupleInfo = { id: string; members: string[]; names: Record<string, string>; status: string };
export type Note = { to: string; kind: Kind; title: string; url: string; tag: string; detail?: string };

const GENERIC = 'เปิดแอปเพื่อดูรายละเอียด';
const other = (c: CoupleInfo, uid: string) => c.members.find((m) => m !== uid);
const nameOf = (c: CoupleInfo, uid: string) => c.names[uid] || 'แฟน';
const live = (c: CoupleInfo) => c.status === 'active' && c.members.length === 2;

type ApptLike = { id: string; createdBy: string; title: string; date: string; start: string; status: string; updatedBy?: string };
const APPT_VERB: Record<string, string> = {
  pending: 'ชวนนัด', countered: 'เสนอเวลาใหม่', accepted: 'ตอบรับนัดแล้ว', declined: 'ปฏิเสธนัด', cancelled: 'ยกเลิกนัด',
};

export function apptNote(a: ApptLike, c: CoupleInfo): Note | null {
  if (!live(c) || !a.updatedBy || !c.members.includes(a.updatedBy) || !APPT_VERB[a.status]) return null;
  const to = other(c, a.updatedBy);
  if (!to) return null;
  return {
    to, kind: 'appts', url: '/appointments', tag: `appt-${a.id}`,
    title: `${nameOf(c, a.updatedBy)}${APPT_VERB[a.status]}`,
    detail: `${a.title} · ${shortThai(a.date)} ${a.start}`,
  };
}

export function complaintNote(x: { author: string; text?: string }, c: CoupleInfo): Note | null {
  if (!live(c) || !c.members.includes(x.author)) return null;
  const to = other(c, x.author);
  return to ? { to, kind: 'us', url: '/us', tag: 'complaint', title: 'มีเรื่องใหม่ในกล่องบ่น' } : null;
}

type AgreementLike = { text: string; proposedBy: string; acceptedBy: string[]; status: string; cancelRequestedBy?: string };
export function agreementNote(g: AgreementLike, c: CoupleInfo): Note | null {
  if (!live(c)) return null;
  if (g.status === 'proposed' && c.members.includes(g.proposedBy)) {
    const to = other(c, g.proposedBy);
    if (!to || g.acceptedBy.includes(to)) return null;
    return { to, kind: 'us', url: '/us', tag: 'agreement', title: `${nameOf(c, g.proposedBy)}เสนอข้อตกลง`, detail: g.text };
  }
  if (g.status === 'cancel_requested' && g.cancelRequestedBy && c.members.includes(g.cancelRequestedBy)) {
    const to = other(c, g.cancelRequestedBy);
    return to ? { to, kind: 'us', url: '/us', tag: 'agreement', title: `${nameOf(c, g.cancelRequestedBy)}ขอยกเลิกข้อตกลง`, detail: g.text } : null;
  }
  return null;
}

export function thanksNote(t: { author: string; text: string }, c: CoupleInfo): Note | null {
  if (!live(c) || !c.members.includes(t.author)) return null;
  const to = other(c, t.author);
  return to ? { to, kind: 'us', url: '/us', tag: 'thanks', title: `${nameOf(c, t.author)}ขอบคุณคุณ`, detail: t.text } : null;
}

/** Owner-only reminder 2 days before the predicted start and on the day. Wording never mentions the cycle. */
export function cycleNote(uid: string, model: CycleModel, loggedToday = false): Note | null {
  if (loggedToday || model.daysUntil == null || !model.lastPeriod) return null;
  if (model.daysUntil !== 2 && model.daysUntil !== 0) return null;
  return { to: uid, kind: 'cycle', url: '/cycle', tag: 'cycle', title: 'WeFlow' };
}

/** Final visible text for a recipient's preferences. */
export function render(n: Note, p: Prefs): { title: string; body: string } {
  if (n.kind === 'cycle') return { title: n.title, body: 'มีการเตือนจากปฏิทินของคุณ' };
  return { title: n.title, body: p.details && n.detail ? n.detail : GENERIC };
}

export function wants(n: Note, p: Prefs): boolean {
  return p[n.kind];
}

/** Day-before exam reminder for the student who owns the exam (from the timetable). */
export function examNote(item: { owner: string; title: string; private: boolean; examId?: string; date: string }, tomorrowKey: string): Note | null {
  if (!item.examId || item.date !== tomorrowKey) return null;
  return { to: item.owner, kind: 'appts', url: '/calendar', tag: `exam-${item.examId}`, title: 'พรุ่งนี้มีสอบ', ...(!item.private && item.title ? { detail: item.title } : {}) };
}

/**
 * Partner changed their mood emoji since the last run. One note per changed member, to the other one.
 * The tag is per author, so a newer mood replaces the older one on the lock screen.
 */
export function moodNotes(c: CoupleInfo & { moods?: Record<string, unknown> }, since: number, now: number): Note[] {
  if (!live(c)) return [];
  const out: Note[] = [];
  for (const from of c.members) {
    const e = readEntry(c.moods?.[from]);
    if (!e || e.at <= since || e.at > now) continue;
    const to = other(c, from);
    if (!to) continue;
    out.push({
      to, kind: 'mood', url: '/', tag: `mood-${from}`,
      title: `${nameOf(c, from)}รู้สึก${e.def.th} ${e.e}`,
      ...(e.note ? { detail: e.note } : {}),
    });
  }
  return out;
}

/** Devices refresh their token's `at` once a day on app open (syncPush). Older ones are leftovers. */
export const TOKEN_MAX_AGE_MS = 60 * 24 * 3600_000;

/** Splits a user's stored tokens into ones to send to and ones to delete (not refreshed in 60 days). */
export function splitTokens(tokens: Record<string, { at?: unknown }>, now: number): { live: string[]; stale: string[] } {
  const live: string[] = [], stale: string[] = [];
  for (const [t, v] of Object.entries(tokens)) {
    const at = typeof v?.at === 'number' ? v.at : 0;
    (now - at > TOKEN_MAX_AGE_MS ? stale : live).push(t);
  }
  return { live, stale };
}
