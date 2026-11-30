import { addDays, diffDays, fromMinutes, isDateKey, keyOf, parseKey, startOfWeekKey, toMinutes, weekdayOf } from './dates';

test('keys round-trip and diff across local dates', () => {
  expect(keyOf(parseKey('2026-11-30'))).toBe('2026-11-30');
  expect(diffDays(parseKey('2026-11-27'), parseKey('2026-12-02'))).toBe(5);
  expect(keyOf(addDays(parseKey('2026-12-31'), 1))).toBe('2027-01-01');
});

test('isDateKey', () => {
  expect(isDateKey('2026-11-30')).toBe(true);
  expect(isDateKey('nickname')).toBe(false);
});

test('minutes', () => {
  expect(toMinutes('24:00')).toBe(1440);
  expect(toMinutes('08:30')).toBe(510);
  expect(fromMinutes(1110)).toBe('18:30');
});

test('weeks start Monday', () => {
  expect(weekdayOf('2026-12-01')).toBe(2);
  expect(startOfWeekKey('2026-12-06')).toBe('2026-11-30');
  expect(startOfWeekKey('2026-11-30')).toBe('2026-11-30');
});
