import { choreFor, familySlots, nextOccurrence, rsvpCount, upcomingExams, votesNeeded, weekTally, type Chore, type FamilyEvent } from './model';
import type { Occurrence } from '../calendar/recurrence';

const chore = (p: Partial<Chore>): Chore => ({ id: 'c', title: 'ล้างจาน', assignees: ['A', 'B', 'C'], rotate: 'none', startKey: '2026-12-07', doneLog: {}, by: 'A', updatedAt: 0, ...p });

test('chores: fixed, daily and weekly rotation', () => {
  expect(choreFor(chore({}), '2026-12-10')).toEqual(['A', 'B', 'C']);
  const d = chore({ rotate: 'daily' });
  expect(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map((k) => choreFor(d, k)[0])).toEqual(['A', 'B', 'C', 'A']);
  const w = chore({ rotate: 'weekly' });
  expect(choreFor(w, '2026-12-13')).toEqual(['A']);
  expect(choreFor(w, '2026-12-14')).toEqual(['B']);
  expect(choreFor(w, '2026-12-01')).toEqual(['A']); // before start: first person
  expect(choreFor(chore({ assignees: [] }), '2026-12-10')).toEqual([]);
});

test('chores: weekly tally counts the last 7 days', () => {
  const t = weekTally([chore({ doneLog: { '2026-12-10': 'A', '2026-12-04': 'A', '2026-12-03': 'B', '2026-12-09': 'B' } })], '2026-12-10');
  expect(t).toEqual({ A: 2, B: 1 });
});

test('important dates: countdown, rollover, age and Feb 29', () => {
  expect(nextOccurrence({ id: '1', title: 'แม่', monthDay: '12-10', kind: 'birthday', by: 'A', year: 1970 }, '2026-12-10')).toEqual({ days: 0, dateKey: '2026-12-10', age: 56 });
  expect(nextOccurrence({ id: '2', title: 'x', monthDay: '01-02', kind: 'other', by: 'A' }, '2026-12-10')).toEqual({ days: 23, dateKey: '2027-01-02' });
  expect(nextOccurrence({ id: '3', title: 'x', monthDay: '02-29', kind: 'birthday', by: 'A' }, '2027-01-01').dateKey).toBe('2027-02-28');
  expect(nextOccurrence({ id: '4', title: 'x', monthDay: '02-29', kind: 'birthday', by: 'A' }, '2028-01-01').dateKey).toBe('2028-02-29');
});

test('rsvp counts and votes needed', () => {
  const e = { rsvp: { A: 'yes', B: 'maybe' } } as unknown as FamilyEvent;
  expect(rsvpCount(e, ['A', 'B', 'C'])).toEqual({ yes: 1, no: 0, maybe: 1, none: 1 });
  expect([1, 2, 3, 4, 5].map(votesNeeded)).toEqual([1, 1, 2, 2, 3]);
});

test('family slots rank by how many are free, then length', () => {
  const o = (owner: string, s: number, e: number, date = '2026-12-11'): Occurrence => ({ itemId: owner + s, owner, date, startMin: s * 60, endMin: e * 60, title: '', private: false });
  const occ = [o('A', 8, 17), o('B', 8, 12), o('C', 18, 20)];
  const slots = familySlots(occ, ['A', 'B', 'C'], '2026-12-11', '2026-12-11', { start: '08:00', end: '22:00' });
  // everyone free 20-22 (2h) beats everyone free 17-18 (1h); partial groups come after
  expect(slots[0]).toEqual({ date: '2026-12-11', startMin: 20 * 60, endMin: 22 * 60, free: ['A', 'B', 'C'] });
  expect(slots[1]).toEqual({ date: '2026-12-11', startMin: 17 * 60, endMin: 18 * 60, free: ['A', 'B', 'C'] });
  expect(slots[2].free.length).toBeLessThan(3);
  // an appointment for everyone ('*') blocks all
  const all = familySlots([o('*', 8, 22)], ['A', 'B'], '2026-12-11', '2026-12-11', { start: '08:00', end: '22:00' });
  expect(all).toEqual([]);
});

test('upcoming exams: only sharers, only exams, in range, soonest first', () => {
  const b = (id: string, owner: string, date: string, examId?: string) => ({ id, owner, title: id, private: false, date, allDay: false, start: '09:00', end: '12:00', repeat: { freq: 'none' as const }, exceptions: [], ...(examId ? { examId } : {}) });
  const items = [b('late', 'K', '2026-12-20', 'e3'), b('soon', 'K', '2026-12-11', 'e1'), b('class', 'K', '2026-12-11'), b('mine', 'M', '2026-12-12', 'e2'), b('old', 'K', '2026-12-01', 'e0')];
  expect(upcomingExams(items, ['K'], '2026-12-10', '2026-12-24').map((i) => i.id)).toEqual(['soon', 'late']);
});
