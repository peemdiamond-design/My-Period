import { planMigration } from './migrate';

const day = { isPeriod: true, flow: 'Medium' as const, isSex: false, note: '' };
const other = { isPeriod: false, isSex: false, note: 'today' };

test('moves date keys only, keeps profile fields', () => {
  const p = planMigration({ '2026-11-29': day, '2026-11-28': day, nickname: 'Dart', coupleId: null }, null)!;
  expect(Object.keys(p.toCopy).sort()).toEqual(['2026-11-28', '2026-11-29']);
  expect(p.toCopy['2026-11-29']).toEqual(day);
  expect(p.legacyKeys.sort()).toEqual(['2026-11-28', '2026-11-29']);
});

test('no-op when there are no date keys', () => {
  expect(planMigration({ nickname: 'x' }, null)).toBeNull();
  expect(planMigration({ nickname: 'x' }, {})).toBeNull();
});

test('re-run after a crash between write and cleanup copies nothing and still cleans up', () => {
  const p = planMigration({ '2026-11-29': day, nickname: 'Dart' }, { '2026-11-29': day })!;
  expect(p.toCopy).toEqual({});
  expect(p.legacyKeys).toEqual(['2026-11-29']);
});

test('legacy keys missing from an existing private/cycle are copied, never dropped', () => {
  // private/cycle was created by a new log while the first migration failed
  const p = planMigration({ '2026-11-28': day, '2026-11-29': day }, { '2026-11-30': other })!;
  expect(Object.keys(p.toCopy).sort()).toEqual(['2026-11-28', '2026-11-29']);
  expect(p.legacyKeys.sort()).toEqual(['2026-11-28', '2026-11-29']);
});

test('an entry already in private/cycle wins over the legacy copy', () => {
  const p = planMigration({ '2026-11-30': day }, { '2026-11-30': other })!;
  expect(p.toCopy).toEqual({});
});
