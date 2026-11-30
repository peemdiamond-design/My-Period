import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseRegText } from './regParser';

// Same layout as the TU registrar "ตารางเรียน/สอบ" page copied with Select All; personal data replaced.
const sample = readFileSync(join(__dirname, '__fixtures__/reg-sample.txt'), 'utf8');

test('reads the semester and every course with its English name', () => {
  const r = parseRegText(sample);
  expect(r.semesterLabel).toBe('2/2569');
  expect(r.courses.map((c) => c.code)).toEqual(['CN103', 'CN201', 'IE121', 'ME100', 'TSE101', 'SC134', 'SC184']);
  expect(r.courses.find((c) => c.code === 'CN201')).toMatchObject({ name: 'OBJECT-ORIENTED PROGRAMMING', nameTh: 'การโปรแกรมเชิงวัตถุ', section: '900001' });
});

test('class days come from the timetable grid, with rooms when shown', () => {
  const by = Object.fromEntries(parseRegText(sample).courses.map((c) => [c.code, c.classes]));
  expect(by.TSE101).toEqual([{ day: 1 }]);
  expect(by.IE121).toEqual([{ day: 2 }, { day: 4 }]);
  expect(by.SC134).toEqual([{ day: 2, room: 'SC3 R204' }, { day: 4 }]);
  expect(by.CN103).toEqual([{ day: 4 }]);
  expect(by.ME100).toEqual([]);   // in the exam table but not in the grid
});

test('exam dates convert Buddhist-era Thai dates and skip "not specified"', () => {
  const by = Object.fromEntries(parseRegText(sample).courses.map((c) => [c.code, c.exams]));
  expect(by.CN103).toEqual([]);
  expect(by.CN201).toEqual([
    { kind: 'mid', date: '2027-03-05', start: '13:30', end: '15:30' },
    { kind: 'final', date: '2027-05-14', start: '09:00', end: '12:00' },
  ]);
  expect(by.IE121).toEqual([{ kind: 'final', date: '2027-05-14', start: '13:00', end: '16:00' }]);
});

test('never returns the student id or name', () => {
  const json = JSON.stringify(parseRegText(sample));
  expect(json).not.toContain('6900000000');
  expect(json).not.toContain('ตัวอย่าง ทดสอบ');
});

test('garbage or another page gives no courses instead of throwing', () => {
  expect(parseRegText('hello').courses).toEqual([]);
  expect(parseRegText('').courses).toEqual([]);
});
