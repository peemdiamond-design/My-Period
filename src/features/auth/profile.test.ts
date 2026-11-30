import { newProfile, shouldAskCycle } from './profile';

test('new profile defaults', () => {
  expect(newProfile({ displayName: 'Dart Somchai', photoURL: null })).toEqual({
    displayName: 'Dart Somchai', nickname: 'Dart', photoURL: null, coupleId: null,
    cycleEnabled: false, cycleAsked: false, theme: 'system', wakeWindow: { start: '08:00', end: '24:00' },
  });
});

test('missing display name falls back', () => {
  expect(newProfile({}).nickname).toBe('ฉัน');
});

test('asks about cycle tracking only once, and never if already tracking', () => {
  const p = newProfile({});
  expect(shouldAskCycle(p)).toBe(true);
  expect(shouldAskCycle({ ...p, cycleAsked: true })).toBe(false);
  expect(shouldAskCycle({ ...p, cycleEnabled: true })).toBe(false);
});
