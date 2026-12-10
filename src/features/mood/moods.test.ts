import { agoTh, emojiFor, EMOJI_PALETTE, isStale, makeEntry, MOODS, NOTE_MAX, readEntry } from './moods';

test('12 moods with unique ids, each default emoji is in the palette', () => {
  expect(MOODS).toHaveLength(12);
  expect(new Set(MOODS.map((m) => m.id)).size).toBe(12);
  for (const m of MOODS) expect(EMOJI_PALETTE).toContain(m.emoji);
});

test('custom emoji is used only when it comes from the palette', () => {
  expect(emojiFor('busy', undefined)).toBe('💻');
  expect(emojiFor('busy', { busy: '📚' })).toBe('📚');
  expect(emojiFor('busy', { busy: 'hello' })).toBe('💻');
});

test('makeEntry trims the note, caps it by character and rejects unknown moods', () => {
  const e = makeEntry('love', { love: '😍' }, `  ${'ก'.repeat(50)}  `, 1000);
  expect(e).toMatchObject({ m: 'love', e: '😍', at: 1000 });
  expect([...e.note]).toHaveLength(NOTE_MAX);
  expect([...makeEntry('sad', undefined, '😢'.repeat(45), 1).note]).toHaveLength(NOTE_MAX);
  expect(() => makeEntry('nope', undefined, '', 1)).toThrow();
});

test('readEntry ignores junk and fills gaps', () => {
  expect(readEntry(null)).toBeNull();
  expect(readEntry({ m: 'nope' })).toBeNull();
  expect(readEntry({ m: 'sleepy' })).toMatchObject({ m: 'sleepy', e: '😴', note: '', at: 0 });
});

test('stale after 24 hours; Thai "ago" labels', () => {
  const now = 10 * 24 * 3600_000;
  expect(isStale(now - 23 * 3600_000, now)).toBe(false);
  expect(isStale(now - 25 * 3600_000, now)).toBe(true);
  expect(agoTh(now - 30_000, now)).toBe('เมื่อกี้');
  expect(agoTh(now - 5 * 60_000, now)).toBe('5 นาทีที่แล้ว');
  expect(agoTh(now - 3 * 3600_000, now)).toBe('3 ชม.ที่แล้ว');
  expect(agoTh(now - 50 * 3600_000, now)).toBe('2 วันที่แล้ว');
});
