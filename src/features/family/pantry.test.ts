import { expect, test } from 'vitest';
import { catOf, expiryState, expiryText, isLow, onList, parseShopText, presetFor, restock, sameName, sortPantry, type PantryItem } from './pantry';

const T = '2026-12-11';
const item = (o: Partial<PantryItem>): PantryItem => ({ id: o.name ?? 'x', name: 'x', qty: 1, unit: 'ชิ้น', place: 'fridge', cat: 'other', low: 0, by: 'P', updatedAt: 0, ...o });

test('presets match the longest word', () => {
  expect(presetFor('ไข่ไก่')).toMatchObject({ unit: 'ฟอง', place: 'fridge', days: 21, low: 3 });
  expect(presetFor('น้ำยาล้างจาน')).toMatchObject({ place: 'other' });
  expect(presetFor('น้ำมันพืช')).toMatchObject({ unit: 'ขวด', place: 'pantry' });
  expect(presetFor('ปลากระป๋อง')).toMatchObject({ unit: 'กระป๋อง' });
  expect(presetFor('อะไรก็ไม่รู้')).toBeNull();
});

test('shopping text splits into name, quantity and unit', () => {
  expect(parseShopText('นมจืด 2 กล่อง')).toEqual({ name: 'นมจืด', qty: 2, unit: 'กล่อง' });
  expect(parseShopText('ไข่ไก่ 10')).toEqual({ name: 'ไข่ไก่', qty: 10, unit: undefined });
  expect(parseShopText('น้ำยาล้างจาน')).toEqual({ name: 'น้ำยาล้างจาน', qty: 1 });
  expect(parseShopText('ไข่ 1 แผง')).toEqual({ name: 'ไข่', qty: 1, unit: 'แผง' });
});

test('expiry states and text', () => {
  expect(expiryState(item({ expiry: '2026-12-10' }), T)).toBe('expired');
  expect(expiryState(item({ expiry: T }), T)).toBe('soon');
  expect(expiryState(item({ expiry: '2026-12-14' }), T)).toBe('soon');
  expect(expiryState(item({ expiry: '2026-12-15' }), T)).toBe('ok');
  expect(expiryState(item({ expiry: '2026-12-10', qty: 0 }), T)).toBe('none');
  expect(expiryState(item({}), T)).toBe('none');
  expect(expiryText('2026-12-09', T)).toBe('หมดอายุแล้ว 2 วัน');
  expect(expiryText(T, T)).toBe('หมดอายุวันนี้');
  expect(expiryText('2026-12-12', T)).toBe('หมดอายุพรุ่งนี้');
  expect(expiryText('2026-12-20', T)).toBe('อีก 9 วัน');
});

test('low stock and the shopping list', () => {
  expect(isLow({ qty: 3, low: 3 })).toBe(true);
  expect(isLow({ qty: 4, low: 3 })).toBe(false);
  expect(isLow({ qty: 0, low: 0 })).toBe(false);
  expect(sameName('นม จืด', 'นมจืด')).toBe(true);
  expect(onList('นมจืด', [{ text: 'นมจืด 2 กล่อง' }])).toBe(true);
  expect(onList('ไข่', [{ text: 'ไข่ไก่' }])).toBe(false);
});

test('restock keeps the earliest expiry among what is left', () => {
  expect(restock({ qty: 2, expiry: '2026-12-12' }, 3, '2026-12-20')).toEqual({ qty: 5, expiry: '2026-12-12' });
  expect(restock({ qty: 0, expiry: '2026-12-01' }, 3, '2026-12-20')).toEqual({ qty: 3, expiry: '2026-12-20' });
  expect(restock({ qty: 2 }, 1, '2026-12-20')).toEqual({ qty: 3, expiry: '2026-12-20' });
  expect(restock({ qty: 2, expiry: '2026-12-12' }, 1)).toEqual({ qty: 3, expiry: '2026-12-12' });
});

test('sort: expired, soon, low, then the rest', () => {
  const l = sortPantry([item({ name: 'ok' }), item({ name: 'low', qty: 1, low: 2 }), item({ name: 'soon', expiry: '2026-12-12' }), item({ name: 'old', expiry: '2026-12-01' })], T);
  expect(l.map((i) => i.name)).toEqual(['old', 'soon', 'low', 'ok']);
});

test('categories: presets set one, old items are guessed from their name', () => {
  expect(presetFor('ไข่ไก่')?.cat).toBe('fresh');
  expect(presetFor('น้ำปลา')?.cat).toBe('seasoning');
  expect(presetFor('ทิชชู่')?.cat).toBe('household');
  expect(presetFor('ยาพาราเซตามอล')?.cat).toBe('medicine');
  expect(presetFor('แชมพู')?.cat).toBe('personal');
  expect(catOf('ขนมปัง')).toBe('food');
  expect(catOf('ขนมปัง', 'snack')).toBe('snack');
  expect(catOf('อะไรสักอย่าง', 'nonsense')).toBe('other');
});
