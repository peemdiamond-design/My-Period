import type { BusyItem } from '../calendar/recurrence';
import { desiredBusy, nextSemester, offDayDates, planSync, type Timetable } from './model';

// 12 Jan 2027 is a Tuesday.
const base = (): Timetable => ({
  semester: { id: 't1', label: '2/2569', start: '2027-01-12', end: '2027-05-08', offDays: ['2027-03-01..2027-03-07', '2027-04-13', '2026-12-31'] },
  courses: {
    c1: {
      code: 'CN201', name: 'Data Structures', color: '#E5484D', private: false,
      sessions: { s1: { day: 1, start: '09:30', end: '12:30', room: '401', kind: 'lecture' }, s2: { day: 3, start: '13:30', end: '16:30', kind: 'lab' } },
      exams: { e1: { date: '2027-03-03', start: '09:00', end: '12:00' } },
    },
  },
  archived: [],
});

test('off days expand ranges, drop dates outside the semester, and fix reversed ranges', () => {
  expect(offDayDates(base().semester!)).toEqual(['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07', '2027-04-13']);
  expect(offDayDates({ ...base().semester!, offDays: ['2027-02-03..2027-02-01'] })).toEqual(['2027-02-01', '2027-02-02', '2027-02-03']);
});

test('each session becomes one weekly item for the whole semester, skipping off days on that weekday', () => {
  const d = desiredBusy(base(), 'A');
  const mon = d.crs_t1_c1_s1;
  expect(mon).toMatchObject({
    owner: 'A', title: 'CN201 Data Structures', private: false, date: '2027-01-18', allDay: false, start: '09:30', end: '12:30',
    repeat: { freq: 'weekly', days: [1], until: '2027-05-08' }, termId: 't1', courseId: 'c1', sessionId: 's1', color: '#E5484D',
  });
  expect(mon.exceptions).toEqual(['2027-03-01']);
  expect(d.crs_t1_c1_s2.date).toBe('2027-01-13');
  expect(d.crs_t1_c1_s2.exceptions).toEqual(['2027-03-03']);
});

test('exams become one-off items', () => {
  expect(desiredBusy(base(), 'A').exm_t1_c1_e1).toMatchObject({ title: 'สอบ CN201', date: '2027-03-03', allDay: false, start: '09:00', end: '12:00', repeat: { freq: 'none' }, examId: 'e1' });
  const t = base(); t.courses.c1.exams.e1 = { date: '2027-03-03' };
  expect(desiredBusy(t, 'A').exm_t1_c1_e1).toMatchObject({ allDay: true });
});

test('no semester means nothing to sync; private courses stay private', () => {
  expect(desiredBusy({ ...base(), semester: null }, 'A')).toEqual({});
  const t = base(); t.courses.c1.private = true;
  expect(desiredBusy(t, 'A').crs_t1_c1_s1.private).toBe(true);
});

const asItem = (id: string, x: object): BusyItem => ({ id, ...(x as Omit<BusyItem, 'id'>) });

test('sync is idempotent and never touches hand-made or partner items', () => {
  const want = desiredBusy(base(), 'A');
  const first = planSync([], want, 'A', 't1');
  expect(first.add.map(([id]) => id).sort()).toEqual(['crs_t1_c1_s1', 'crs_t1_c1_s2', 'exm_t1_c1_e1']);
  const existing = [
    ...Object.entries(want).map(([id, x]) => asItem(id, x)),
    asItem('hand1', { owner: 'A', title: 'ทำงาน', private: false, date: '2027-01-12', allDay: true, repeat: { freq: 'none' }, exceptions: [] }),
    asItem('crs_t1_x_y', { owner: 'B', title: 'partner course', private: false, date: '2027-01-12', allDay: true, repeat: { freq: 'none' }, exceptions: [], termId: 't1', courseId: 'x' }),
    asItem('crs_old_c1_s1', { owner: 'A', title: 'last term', private: false, date: '2026-08-10', allDay: false, repeat: { freq: 'weekly', days: [1] }, exceptions: [], termId: 'old', courseId: 'c1' }),
  ];
  expect(planSync(existing, want, 'A', 't1')).toEqual({ add: [], update: [], remove: [] });
  // Between terms (no semester set) nothing is touched at all.
  expect(planSync(existing, {}, 'A', null)).toEqual({ add: [], update: [], remove: [] });
});

test('editing or deleting a course updates or removes only its items', () => {
  const t = base();
  const existing = Object.entries(desiredBusy(t, 'A')).map(([id, x]) => asItem(id, x));
  t.courses.c1.sessions.s1.start = '10:00';
  delete t.courses.c1.sessions.s2;
  const p = planSync(existing, desiredBusy(t, 'A'), 'A', 't1');
  expect(p.update.map(([id]) => id)).toEqual(['crs_t1_c1_s1']);
  expect(p.remove).toEqual(['crs_t1_c1_s2']);
  expect(p.add).toEqual([]);
});

test('next semester archives the old one and keeps courses without exams when asked', () => {
  const n = nextSemester(base(), true);
  expect(n.semester).toBeNull();
  expect(n.archived).toHaveLength(1);
  expect(Object.keys(n.courses)).toEqual(['c1']);
  expect(n.courses.c1.exams).toEqual({});
  expect(nextSemester(base(), false).courses).toEqual({});
});
