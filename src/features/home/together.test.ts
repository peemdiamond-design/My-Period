import { togetherStats } from './together';

test('counts the first day as day 1', () => {
  expect(togetherStats('2025-02-14', '2025-02-14')!.days).toBe(1);
  expect(togetherStats('2025-02-14', '2026-11-30')!.days).toBe(655);
});

test('next milestone is whichever comes first: a 100-day mark or the anniversary', () => {
  // day 655 → 700 days in 45 days; 2nd anniversary on 2027-02-14 is 76 days away.
  expect(togetherStats('2025-02-14', '2026-11-30')!.next).toEqual({ label: 'ครบ 700 วัน', inDays: 45, date: '2027-01-14' });
  // day 350 → 400 days in 50 days; 1st anniversary in 15 days.
  expect(togetherStats('2025-02-14', '2026-01-30')!.next).toEqual({ label: 'ครบรอบ 1 ปี', inDays: 15, date: '2026-02-14' });
});

test('today being a milestone is celebrated, and a future start date shows nothing', () => {
  expect(togetherStats('2025-02-14', '2026-02-14')!.today).toBe('ครบรอบ 1 ปี');
  expect(togetherStats('2025-02-14', '2025-05-24')!.today).toBe('ครบ 100 วัน');
  expect(togetherStats('2025-02-14', '2025-05-25')!.today).toBeNull();
  expect(togetherStats('2027-01-01', '2026-11-30')).toBeNull();
});

test('29 Feb anniversaries fall on 28 Feb in non-leap years', () => {
  expect(togetherStats('2024-02-29', '2025-02-20')!.next).toMatchObject({ label: 'ครบรอบ 1 ปี', date: '2025-02-28' });
});
