import { FieldPath } from 'firebase/firestore';
import { dayWrite } from './cycleWrites';

test('a saved day replaces the whole entry so cleared fields disappear', () => {
  const entry = { isPeriod: true, flow: 'Light' as const, isSex: false, note: '' };
  const w = dayWrite('2026-11-30', entry);
  expect(w.data).toEqual({ entries: { '2026-11-30': entry } });
  expect(w.options.mergeFields).toHaveLength(1);
  expect(w.options.mergeFields[0].isEqual(new FieldPath('entries', '2026-11-30'))).toBe(true);
});
