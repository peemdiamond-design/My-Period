import { fromDoc } from './profileRepo';
import { newProfile } from './profile';

vi.mock('../../lib/firebase', () => ({ db: {} }));

test('profile keeps custom mood emoji and the busy-times location', () => {
  const p = fromDoc({ nickname: 'พีม', moodEmoji: { happy: '🥳' }, busyHome: 'people' }, newProfile({ displayName: 'x' }));
  expect(p.moodEmoji).toEqual({ happy: '🥳' });
  expect(p.busyHome).toBe('people');
  const q = fromDoc({ nickname: 'พีม' }, newProfile({ displayName: 'x' }));
  expect(q.moodEmoji).toBeUndefined();
  expect(q.busyHome).toBeUndefined();
});
