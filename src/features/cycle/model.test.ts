import { addDays, keyOf, parseKey } from '../../lib/dates';
import { computeModel, isEmptyEntry, phaseOf, type Entries } from './model';

function periodFrom(start: string, days: number, into: Entries = {}): Entries {
  for (let i = 0; i < days; i++) into[keyOf(addDays(parseKey(start), i))] = { isPeriod: true, flow: 'Medium', isSex: false, note: '' };
  return into;
}
const fx: Entries = {};
periodFrom('2026-09-02', 5, fx);
periodFrom('2026-09-30', 5, fx);
periodFrom('2026-10-30', 5, fx);
const DEF = { cycleLength: 28, periodLength: 5 };
const TODAY = parseKey('2026-11-10');

test('averages and next start', () => {
  const m = computeModel(fx, TODAY, DEF);
  expect(m.periods).toHaveLength(3);
  expect(m.avgCycle).toBe(29);
  expect(m.avgPeriod).toBe(5);
  expect(keyOf(m.nextStart!)).toBe('2026-11-28');
  expect(m.cycleDay).toBe(12);
  expect(m.daysUntil).toBe(18);
});

test('fertile window is ovulation -5..+1 and never on logged period days', () => {
  const m = computeModel(fx, TODAY, DEF);
  expect(m.ovulation.has('2026-11-14')).toBe(true);
  expect(m.fertile.has('2026-11-09')).toBe(true);
  expect(m.fertile.has('2026-11-15')).toBe(true);
  expect(m.fertile.has('2026-11-16')).toBe(false);
  expect(m.fertile.has('2026-10-30')).toBe(false);
});

test('predicted days start on the next start and skip the past', () => {
  const m = computeModel(fx, TODAY, DEF);
  expect(m.predicted.has('2026-11-28')).toBe(true);
  expect(m.predicted.has('2026-12-02')).toBe(true);
  expect(m.predicted.has('2026-12-03')).toBe(false);
});

test('a one-day gap stays inside the same period', () => {
  const e: Entries = {};
  for (const k of ['2026-11-01', '2026-11-02', '2026-11-04']) e[k] = { isPeriod: true, isSex: false, note: '' };
  const m = computeModel(e, TODAY, DEF);
  expect(m.periods).toHaveLength(1);
  expect(m.periods[0].length).toBe(4);
});

test('no data falls back to defaults', () => {
  const m = computeModel({}, TODAY, { cycleLength: 30, periodLength: 6 });
  expect(m.avgCycle).toBe(30);
  expect(m.avgPeriod).toBe(6);
  expect(m.lastPeriod).toBeNull();
  expect(m.nextStart).toBeNull();
});

test('phaseOf and isEmptyEntry', () => {
  const m = computeModel(fx, TODAY, DEF);
  expect(phaseOf(m, fx, '2026-10-31')).toBe('period');
  expect(phaseOf(m, fx, '2026-11-14')).toBe('ovulation');
  expect(phaseOf(m, fx, '2026-11-10')).toBe('fertile');
  expect(phaseOf(m, fx, '2026-11-29')).toBe('predicted');
  expect(phaseOf(m, fx, '2026-11-20')).toBe('');
  expect(isEmptyEntry({ isPeriod: false, isSex: false, note: '  ' })).toBe(true);
  expect(isEmptyEntry({ isPeriod: false, isSex: false, note: '', moods: ['happy'] })).toBe(false);
});
