import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Timetable } from './model';
import { parseRegText } from './regParser';
import { regToCourses, type ImportPicks } from './regImport';

const parsed = parseRegText(readFileSync(join(__dirname, '__fixtures__/reg-sample.txt'), 'utf8'));
const empty: Timetable = { semester: null, courses: {}, archived: [] };
const allTimes = (): ImportPicks => Object.fromEntries(parsed.courses.map((c) => [c.code, { include: true, times: c.classes.map(() => ({ start: '09:30', end: '12:30' })) }]));

test('every included class needs a valid time before import', () => {
  const picks = allTimes();
  picks.CN201.times[0] = { start: '', end: '' };
  expect(regToCourses(parsed, picks, empty)).toEqual({ error: 'ใส่เวลาเรียนให้ครบ: CN201' });
  picks.CN201.times[0] = { start: '13:00', end: '12:00' };
  expect(regToCourses(parsed, picks, empty)).toEqual({ error: 'เวลาจบต้องหลังเวลาเริ่ม: CN201' });
});

test('builds courses with sessions on the right days, exams, and distinct colours', () => {
  const r = regToCourses(parsed, allTimes(), empty);
  if ('error' in r) throw new Error(r.error);
  const list = Object.values(r.courses);
  expect(list).toHaveLength(7);
  const ie = list.find((c) => c.code === 'IE121')!;
  expect(Object.values(ie.sessions).map((s) => s.day)).toEqual([2, 4]);
  expect(Object.values(ie.exams)).toEqual([{ date: '2027-05-14', start: '13:00', end: '16:00' }]);
  expect(list.find((c) => c.code === 'ME100')!.sessions).toEqual({});
  expect(new Set(list.map((c) => c.color)).size).toBeGreaterThanOrEqual(7);
  expect(r.semesterLabel).toBe('2/2569');
});

test('courses already in the timetable and unticked courses are skipped', () => {
  const existing: Timetable = { ...empty, courses: { x: { code: 'CN201', name: 'mine', color: '#000', private: false, sessions: {}, exams: {} } } };
  const picks = allTimes(); picks.SC184.include = false;
  const r = regToCourses(parsed, picks, existing);
  if ('error' in r) throw new Error(r.error);
  expect(Object.values(r.courses).map((c) => c.code).sort()).toEqual(['CN103', 'IE121', 'ME100', 'SC134', 'TSE101']);
});
