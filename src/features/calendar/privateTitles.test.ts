import { splitForStorage, withPrivateTitles } from './privateTitles';
import type { BusyItem } from './recurrence';

const item = (p: Partial<BusyItem>): BusyItem => ({ id: 'b1', owner: 'A', title: 'หมอฟัน', private: true, date: '2026-12-01', allDay: true, repeat: { freq: 'none' }, exceptions: [], ...p });

test('a private item is stored on the couple doc without its title', () => {
  const { shared, privateTitle } = splitForStorage(item({}));
  expect(shared.title).toBe('');
  expect(JSON.stringify(shared)).not.toContain('หมอฟัน');
  expect(privateTitle).toBe('หมอฟัน');
});

test('a public item keeps its title on the couple doc', () => {
  const { shared, privateTitle } = splitForStorage(item({ private: false }));
  expect(shared.title).toBe('หมอฟัน');
  expect(privateTitle).toBeUndefined();
});

test('the owner sees their private titles again; the partner does not', () => {
  const stored = [{ ...item({}), title: '' }, item({ id: 'b2', owner: 'B', title: '', private: true })];
  const mine = withPrivateTitles(stored, 'A', { b1: 'หมอฟัน', b2: 'leak' });
  expect(mine.find((i) => i.id === 'b1')!.title).toBe('หมอฟัน');
  expect(mine.find((i) => i.id === 'b2')!.title).toBe('');
});
