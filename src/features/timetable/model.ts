/**
 * Semester timetable → calendar busy items. Pure; no Firebase.
 *
 * Each course session becomes ONE weekly busy item with a deterministic id (crs_{term}_{course}_{session}),
 * so syncing twice never duplicates and editing a course updates its items in place.
 */
import { addDaysKey, weekdayOf } from '../../lib/dates';
import type { BusyItem, Repeat } from '../calendar/recurrence';

export type SessionKind = 'lecture' | 'lab' | 'other';
export type Session = { day: number; start: string; end: string; room?: string; kind: SessionKind };
export type Exam = { date: string; start?: string; end?: string; note?: string };
export type Course = { code?: string; name: string; color: string; private: boolean; sessions: Record<string, Session>; exams: Record<string, Exam> };
/** offDays entries are 'YYYY-MM-DD' or a range 'YYYY-MM-DD..YYYY-MM-DD'. */
export type Semester = { id: string; label: string; start: string; end: string; offDays: string[] };
export type Timetable = { semester: Semester | null; courses: Record<string, Course>; archived: { semester: Semester; courses: Record<string, Course> }[] };

/** termId scopes sync to one semester, so a new term never rewrites or deletes the old term's classes. */
export type CourseBusy = Omit<BusyItem, 'id'> & { termId: string; courseId: string; sessionId?: string; examId?: string; color: string };

export const KIND_TH: Record<SessionKind, string> = { lecture: 'บรรยาย', lab: 'แล็บ', other: 'อื่นๆ' };
/** Readable on both the light and dark themes. */
export const COURSE_COLORS = ['#E5484D', '#F76B15', '#E2A336', '#30A46C', '#12A594', '#0090FF', '#6E56CF', '#D6409F'];
/** Common TU class slots as quick picks. */
export const TU_SLOTS: [string, string][] = [['09:30', '11:00'], ['11:00', '12:30'], ['13:30', '15:00'], ['15:00', '16:30'], ['09:30', '12:30'], ['13:30', '16:30']];
/**
 * Official semester dates are not hard-coded: they could not be verified from TU's registrar
 * (reg.tu.ac.th) when this was written. Users enter dates from their university's calendar.
 */
export const REGISTRAR_CALENDAR_URL = 'https://reg.tu.ac.th';

export const newId = (): string => Math.random().toString(36).slice(2, 10);

export function offDayDates(s: Semester): string[] {
  const out = new Set<string>();
  for (const raw of s.offDays) {
    let [a, b] = raw.split('..');
    b = b ?? a;
    if (b < a) [a, b] = [b, a];
    for (let k = a; k <= b; k = addDaysKey(k, 1)) if (k >= s.start && k <= s.end) out.add(k);
  }
  return [...out].sort();
}

const firstOnOrAfter = (from: string, day: number) => addDaysKey(from, (day - weekdayOf(from) + 7) % 7);
const titleOf = (c: Course) => (c.code ? `${c.code} ${c.name}` : c.name);

export function desiredBusy(t: Timetable, owner: string): Record<string, CourseBusy> {
  const s = t.semester;
  if (!s) return {};
  const off = offDayDates(s);
  const out: Record<string, CourseBusy> = {};
  for (const [courseId, c] of Object.entries(t.courses)) {
    for (const [sessionId, x] of Object.entries(c.sessions)) {
      const date = firstOnOrAfter(s.start, x.day);
      if (date > s.end) continue;
      const repeat: Repeat = { freq: 'weekly', days: [x.day], until: s.end };
      out[`crs_${s.id}_${courseId}_${sessionId}`] = {
        owner, title: titleOf(c), private: c.private, date, allDay: false, start: x.start, end: x.end,
        repeat, exceptions: off.filter((k) => weekdayOf(k) === x.day), termId: s.id, courseId, sessionId, color: c.color,
      };
    }
    for (const [examId, e] of Object.entries(c.exams)) {
      const timed = !!(e.start && e.end);
      out[`exm_${s.id}_${courseId}_${examId}`] = {
        owner, title: `สอบ ${c.code || c.name}`, private: c.private, date: e.date, allDay: !timed,
        ...(timed ? { start: e.start, end: e.end } : {}), repeat: { freq: 'none' }, exceptions: [], termId: s.id, courseId, examId, color: c.color,
      };
    }
  }
  return out;
}

const SYNC_KEYS = ['title', 'private', 'date', 'allDay', 'start', 'end', 'repeat', 'exceptions', 'termId', 'courseId', 'sessionId', 'examId', 'color'] as const;
const pick = (x: object) => JSON.stringify(SYNC_KEYS.map((k) => (x as Record<string, unknown>)[k] ?? null));

export type SyncPlan = { add: [string, CourseBusy][]; update: [string, CourseBusy][]; remove: string[] };

/**
 * Only this owner's items from this term are compared. Hand-made items, the partner's items and
 * earlier terms' classes are never touched. No current term (termId null) → nothing to do.
 */
export function planSync(existing: BusyItem[], desired: Record<string, CourseBusy>, owner: string, termId: string | null): SyncPlan {
  if (!termId) return { add: [], update: [], remove: [] };
  const mine = new Map(existing.filter((i) => i.owner === owner && (i as Partial<CourseBusy>).termId === termId).map((i) => [i.id, i]));
  const plan: SyncPlan = { add: [], update: [], remove: [] };
  for (const [id, want] of Object.entries(desired)) {
    const have = mine.get(id);
    if (!have) plan.add.push([id, want]);
    else if (pick(have) !== pick(want)) plan.update.push([id, want]);
  }
  for (const id of mine.keys()) if (!(id in desired)) plan.remove.push(id);
  return plan;
}

export function nextSemester(t: Timetable, keepCourses: boolean): Timetable {
  const archived = t.semester ? [...t.archived, { semester: t.semester, courses: t.courses }] : t.archived;
  const courses = keepCourses
    ? Object.fromEntries(Object.entries(t.courses).map(([id, c]) => [id, { ...c, exams: {} }]))
    : {};
  return { semester: null, courses, archived };
}

export const sessionsOnDay = (t: Timetable, day: number) =>
  Object.entries(t.courses)
    .flatMap(([courseId, c]) => Object.entries(c.sessions).filter(([, s]) => s.day === day).map(([sessionId, s]) => ({ courseId, sessionId, course: c, session: s })))
    .sort((a, b) => a.session.start.localeCompare(b.session.start));
