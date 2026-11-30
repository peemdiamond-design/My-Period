import { bestSlot, commonFree } from './freeTime';
import type { Occurrence } from './recurrence';
import { toMinutes } from '../../lib/dates';

const DAY = '2026-12-04';
const occ = (owner: string, s: string, e: string, extra: Partial<Occurrence> = {}): Occurrence => ({
  itemId: 'x', owner, date: DAY, startMin: toMinutes(s), endMin: toMinutes(e), title: 't', private: false, ...extra,
});
const WAKE = { start: '08:00', end: '24:00' };

test('common free merges both people and respects wake window and min length', () => {
  const o = [occ('A', '09:00', '17:00'), occ('B', '08:00', '12:00'), occ('B', '13:00', '18:30'), occ('A', '20:00', '20:30')];
  expect(commonFree(o, ['A', 'B'], DAY, WAKE)).toEqual([{ startMin: 1110, endMin: 1200 }, { startMin: 1230, endMin: 1440 }]);
});

test('gaps shorter than 60 minutes are dropped', () => {
  const o = [occ('A', '08:00', '12:00'), occ('B', '12:45', '24:00')];
  expect(commonFree(o, ['A', 'B'], DAY, WAKE)).toEqual([]);
});

test('a free day is the whole wake window', () => {
  expect(commonFree([], ['A', 'B'], DAY, WAKE)).toEqual([{ startMin: 480, endMin: 1440 }]);
});

test('private items still block time', () => {
  const o = [occ('A', '10:00', '11:00', { private: true })];
  expect(commonFree(o, ['A', 'B'], DAY, { start: '10:00', end: '11:00' })).toEqual([]);
});

test('accepted appointments (owner "*") count as busy for both', () => {
  const o = [occ('*', '08:00', '20:00')];
  expect(commonFree(o, ['A', 'B'], DAY, WAKE)).toEqual([{ startMin: 1200, endMin: 1440 }]);
});

test('other people and other days are ignored', () => {
  const o = [occ('C', '08:00', '24:00'), { ...occ('A', '08:00', '24:00'), date: '2026-12-05' }];
  expect(commonFree(o, ['A', 'B'], DAY, WAKE)).toEqual([{ startMin: 480, endMin: 1440 }]);
});

test('bestSlot picks the longest common slot across days', () => {
  const o = [occ('A', '08:00', '22:00'), { ...occ('B', '08:00', '11:00'), date: '2026-12-05' }];
  expect(bestSlot(o, ['A', 'B'], '2026-12-04', '2026-12-05', WAKE)).toEqual({ date: '2026-12-05', startMin: 660, endMin: 1440 });
});
