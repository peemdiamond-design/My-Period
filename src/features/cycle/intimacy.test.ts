import { computeModel, type Entries } from './model';
import { intimacyStats } from './intimacy';

const T = new Date(2026, 10, 30); // 30 Nov 2026
const sex = (p?: 'protected' | 'unprotected' | 'unsure') => ({ isPeriod: false, isSex: true, note: '', ...(p ? { sexProtection: p } : {}) });
const entries: Entries = {
  '2026-04-06': sex(),
  '2026-10-14': sex('protected'),
  '2026-11-06': { isPeriod: true, flow: 'Medium', isSex: true, note: '' },
  '2026-11-22': sex('unprotected'),
  '2026-11-29': { isPeriod: true, flow: 'Medium', isSex: false, note: '' },
  '2026-12-05': sex(), // future: never counted
};
const model = computeModel(entries, T, { cycleLength: 28, periodLength: 5 });

test('counts this month, last 30 days and days since last time', () => {
  const s = intimacyStats(entries, model, T, 'all');
  expect(s.thisMonth).toBe(2);
  expect(s.last30).toBe(2);
  expect(s.lastDaysAgo).toBe(8);
  expect(s.total).toBe(4);
});

test('range filter limits in-range count, protection split and log', () => {
  const s = intimacyStats(entries, model, T, '90');
  expect(s.inRange).toBe(3);
  expect(s.protection).toEqual({ protected: 1, unprotected: 1, unsure: 1 });
  expect(s.log).toEqual(['2026-11-22', '2026-11-06', '2026-10-14']);
  expect(intimacyStats(entries, model, T, 'all').log).toHaveLength(4);
});

test('six month bars end with the current month', () => {
  const s = intimacyStats(entries, model, T, 'all');
  expect(s.perMonth.map((m) => m.value)).toEqual([0, 0, 0, 0, 1, 2]);
  expect(s.perMonth.at(-1)!.label).toBe('พ.ย.');
});

test('no entries gives zeros and no last time', () => {
  const empty = computeModel({}, T, { cycleLength: 28, periodLength: 5 });
  const s = intimacyStats({}, empty, T, 'all');
  expect(s).toMatchObject({ thisMonth: 0, last30: 0, lastDaysAgo: null, inRange: 0, total: 0, log: [] });
});
