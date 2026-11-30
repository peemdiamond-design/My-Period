import { addDays, keyOf, parseKey } from '../../lib/dates';
import { computeModel, type Entries } from './model';
import { buildShareSummary, partnerPhase } from './shareSummary';

const fx: Entries = {};
for (const s of ['2026-09-02', '2026-09-30', '2026-10-30'])
  for (let i = 0; i < 5; i++) fx[keyOf(addDays(parseKey(s), i))] = { isPeriod: true, flow: 'Medium', isSex: true, sexProtection: 'unprotected', note: 'secret note', moods: ['sad'], symptoms: ['cramps'] };
const now = parseKey('2026-11-10');
const m = computeModel(fx, now, { cycleLength: 28, periodLength: 5 });

test('none shares nothing', () => {
  expect(buildShareSummary(m, 'none', 'Dart', now)).toBeNull();
});

test('phase shares dates but no fertile window', () => {
  const s = buildShareSummary(m, 'phase', 'Dart', now)!;
  expect(s.name).toBe('Dart');
  expect(s.lastStart).toBe('2026-10-30');
  expect(s.lastEnd).toBe('2026-11-03');
  expect(s.nextStarts).toEqual(['2026-11-28', '2026-12-27', '2027-01-25']);
  expect(s.fertile).toEqual([]);
});

test('phase_fertile includes two windows', () => {
  const s = buildShareSummary(m, 'phase_fertile', 'Dart', now)!;
  expect(s.fertile).toHaveLength(2);
  expect(s.fertile[0]).toEqual({ start: '2026-11-09', end: '2026-11-15', ovulation: '2026-11-14' });
});

test('summary never carries private fields', () => {
  const json = JSON.stringify(buildShareSummary(m, 'phase_fertile', 'Dart', now));
  for (const k of ['note', 'moods', 'symptoms', 'isSex', 'sexProtection', 'secret', 'cramps']) expect(json).not.toContain(k);
});

test('partner phases', () => {
  const s = buildShareSummary(m, 'phase', 'Dart', now)!;
  expect(partnerPhase(s, parseKey('2026-11-25'))).toMatchObject({ phase: 'pms', daysUntil: 3 });
  expect(partnerPhase(s, parseKey('2026-11-15'))).toMatchObject({ phase: 'normal', daysUntil: 13 });
  expect(partnerPhase(s, parseKey('2026-11-01'))).toMatchObject({ phase: 'period', dayOfPeriod: 3 });
  expect(partnerPhase(s, parseKey('2026-11-30'))).toMatchObject({ phase: 'late' });
});

test('calendar level adds the logged period days (recent only) and fertile windows', () => {
  const s = buildShareSummary(m, 'calendar', 'Dart', now)!;
  expect(s.periodDays).toEqual([
    '2026-09-02', '2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06',
    '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04',
    '2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03',
  ]);
  expect(s.fertile).toHaveLength(2);
  expect(buildShareSummary(m, 'phase_fertile', 'Dart', now)!.periodDays).toBeUndefined();
  // Older than ~6 months is not shared.
  const old = computeModel({ '2026-01-05': { isPeriod: true, isSex: false, note: '' }, ...fx }, now, { cycleLength: 28, periodLength: 5 });
  expect(buildShareSummary(old, 'calendar', 'Dart', now)!.periodDays).not.toContain('2026-01-05');
});

test('the shared calendar still carries nothing private', () => {
  const json = JSON.stringify(buildShareSummary(m, 'calendar', 'Dart', now));
  for (const k of ['note', 'moods', 'symptoms', 'isSex', 'sexProtection', 'secret', 'cramps', 'unprotected']) expect(json).not.toContain(k);
});
