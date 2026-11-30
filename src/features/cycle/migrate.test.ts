import { planMigration } from './migrate';

const day = { isPeriod: true, flow: 'Medium', isSex: false, note: '' };

test('moves date keys only, keeps profile fields', () => {
  const p = planMigration({ '2026-11-29': day, '2026-11-28': day, nickname: 'Dart', coupleId: null }, false)!;
  expect(Object.keys(p.entries).sort()).toEqual(['2026-11-28', '2026-11-29']);
  expect(p.entries['2026-11-29']).toEqual(day);
  expect(p.legacyKeys.sort()).toEqual(['2026-11-28', '2026-11-29']);
});

test('no-op when private/cycle already exists', () => {
  expect(planMigration({ '2026-11-29': day }, true)).toBeNull();
});

test('no-op when there are no date keys', () => {
  expect(planMigration({ nickname: 'x' }, false)).toBeNull();
});

test('re-run after a crash between write and cleanup is a no-op', () => {
  // private/cycle was written, legacy keys still on the root doc
  expect(planMigration({ '2026-11-29': day, nickname: 'Dart' }, true)).toBeNull();
});
