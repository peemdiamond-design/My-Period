import { dayMarks, monthGridKeys, timeText } from './monthGrid';
import type { Occurrence } from './recurrence';

test('month grid starts on Sunday and fills whole weeks', () => {
  const keys = monthGridKeys(2026, 10); // November 2026: 1 Nov is a Sunday, 30 days
  expect(keys[0]).toBe('2026-11-01');
  expect(keys).toHaveLength(35);
  expect(keys.at(-1)).toBe('2026-12-05');
  const dec = monthGridKeys(2026, 11); // 1 Dec 2026 is a Tuesday
  expect(dec.slice(0, 3)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01']);
  expect(dec.length % 7).toBe(0);
});

const o = (owner: string, date = '2026-11-30'): Occurrence => ({ itemId: owner, owner, date, startMin: 540, endMin: 600, title: 't', private: false });

test('day marks say whose plans fall on a day', () => {
  const occ = [o('A'), o('*'), o('B', '2026-12-01')];
  expect(dayMarks(occ, '2026-11-30', 'A')).toMatchObject({ me: true, partner: false, both: true });
  expect(dayMarks(occ, '2026-12-01', 'A')).toMatchObject({ me: false, partner: true, both: false });
  expect(dayMarks(occ, '2026-12-02', 'A')).toMatchObject({ me: false, partner: false, both: false });
});

test('time text shows all-day items plainly', () => {
  expect(timeText(540, 720)).toBe('09:00–12:00');
  expect(timeText(0, 1440)).toBe('ทั้งวัน');
});

test('a person\'s bar takes the colour of their first class that day', () => {
  const occ = [{ ...o('A'), startMin: 600, color: '#0090FF' }, { ...o('A'), startMin: 540, color: '#E5484D' }, o('B')];
  expect(dayMarks(occ, '2026-11-30', 'A')).toEqual({ me: true, partner: true, both: false, meColor: '#E5484D' });
});
