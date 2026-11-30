import { defaultWeeklyDays, displayTitle, expandBusy, repeatLabel, type BusyItem } from './recurrence';

const busy = (p: Partial<BusyItem>): BusyItem => ({
  id: 'b1', owner: 'A', title: 'เรียน', private: false, date: '2026-11-03', allDay: false, start: '09:00', end: '12:00', repeat: { freq: 'none' }, exceptions: [], ...p,
});

test('one-off item appears once inside the range only', () => {
  expect(expandBusy([busy({})], '2026-11-01', '2026-11-30').map((o) => o.date)).toEqual(['2026-11-03']);
  expect(expandBusy([busy({})], '2026-11-04', '2026-11-30')).toEqual([]);
});

test('every Tuesday until end of term, minus one excluded day', () => {
  const item = busy({ repeat: { freq: 'weekly', days: [2], until: '2026-11-24' }, exceptions: ['2026-11-17'] });
  expect(expandBusy([item], '2026-11-01', '2026-12-31').map((o) => o.date)).toEqual(['2026-11-03', '2026-11-10', '2026-11-24']);
});

test('weekly on Tue + Thu', () => {
  const item = busy({ date: '2026-12-01', repeat: { freq: 'weekly', days: [2, 4] } });
  expect(expandBusy([item], '2026-12-01', '2026-12-07').map((o) => o.date)).toEqual(['2026-12-01', '2026-12-03']);
});

test('repeat never starts before its first date', () => {
  const item = busy({ date: '2026-12-03', repeat: { freq: 'weekly', days: [4] } });
  expect(expandBusy([item], '2026-11-01', '2026-12-10').map((o) => o.date)).toEqual(['2026-12-03', '2026-12-10']);
});

test('daily with until', () => {
  const item = busy({ date: '2026-12-01', repeat: { freq: 'daily', until: '2026-12-03' } });
  expect(expandBusy([item], '2026-11-01', '2026-12-31').map((o) => o.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
});

test('occurrences carry minutes; all-day covers the whole day', () => {
  const [o] = expandBusy([busy({})], '2026-11-03', '2026-11-03');
  expect(o).toMatchObject({ itemId: 'b1', owner: 'A', startMin: 540, endMin: 720 });
  const [d] = expandBusy([busy({ allDay: true, start: undefined, end: undefined })], '2026-11-03', '2026-11-03');
  expect(d).toMatchObject({ startMin: 0, endMin: 1440 });
});

test('defaultWeeklyDays picks the weekday of the entry', () => {
  expect(defaultWeeklyDays('2026-12-01')).toEqual([2]);
});

test('repeat labels read naturally', () => {
  expect(repeatLabel({ freq: 'weekly', days: [2] })).toBe('ทุกวันอังคาร');
  expect(repeatLabel({ freq: 'weekly', days: [2, 4] })).toBe('ทุก อ. พฤ.');
  expect(repeatLabel({ freq: 'daily' })).toBe('ทุกวัน');
  expect(repeatLabel({ freq: 'none' })).toBe('ไม่ซ้ำ');
});

test('private items hide their title from the partner', () => {
  const [o] = expandBusy([busy({ private: true, title: 'หมอฟัน' })], '2026-11-03', '2026-11-03');
  expect(displayTitle(o, 'B')).toBe('ไม่ว่าง');
  expect(displayTitle(o, 'A')).toBe('หมอฟัน');
});
