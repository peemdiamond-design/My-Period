import { toMinutes } from '../../lib/dates';
import { COURSE_COLORS, newId, type Course, type Timetable } from './model';
import type { RegParse } from './regParser';

/** Per course code: include it?, and the time chosen for each class (same order as RegCourse.classes). */
export type ImportPicks = Record<string, { include: boolean; times: { start: string; end: string }[] }>;

/** Turns a reg parse plus the user's chosen times into new courses. Skips codes already in the timetable. */
export function regToCourses(parsed: RegParse, picks: ImportPicks, existing: Timetable): { courses: Record<string, Course>; semesterLabel?: string } | { error: string } {
  const have = new Set(Object.values(existing.courses).map((c) => c.code).filter(Boolean));
  const used = Object.values(existing.courses).map((c) => c.color);
  const courses: Record<string, Course> = {};
  let colorIdx = 0;
  const nextColor = () => {
    const free = COURSE_COLORS.filter((c) => !used.includes(c));
    const pool = free.length ? free : COURSE_COLORS;
    return pool[colorIdx++ % pool.length];
  };
  for (const c of parsed.courses) {
    const p = picks[c.code];
    if (!p?.include || have.has(c.code)) continue;
    const sessions: Course['sessions'] = {};
    for (let i = 0; i < c.classes.length; i++) {
      const t = p.times[i];
      if (!t?.start || !t?.end) return { error: `ใส่เวลาเรียนให้ครบ: ${c.code}` };
      if (toMinutes(t.end) <= toMinutes(t.start)) return { error: `เวลาจบต้องหลังเวลาเริ่ม: ${c.code}` };
      sessions[newId()] = { day: c.classes[i].day, start: t.start, end: t.end, kind: 'lecture', ...(c.classes[i].room ? { room: c.classes[i].room } : {}) };
    }
    const exams: Course['exams'] = {};
    for (const e of c.exams) exams[newId()] = { date: e.date, ...(e.start && e.end ? { start: e.start, end: e.end } : {}) };
    courses[newId()] = { code: c.code, name: c.name, color: nextColor(), private: false, sessions, exams };
  }
  return { courses, ...(parsed.semesterLabel ? { semesterLabel: parsed.semesterLabel } : {}) };
}
