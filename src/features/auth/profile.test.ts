import { newProfile } from './profile';

test('new profile defaults', () => {
  expect(newProfile({ displayName: 'Dart Somchai', photoURL: null })).toEqual({
    displayName: 'Dart Somchai', nickname: 'Dart', photoURL: null, coupleId: null,
    cycleEnabled: false, theme: 'system', wakeWindow: { start: '08:00', end: '24:00' },
  });
});

test('missing display name falls back', () => {
  expect(newProfile({}).nickname).toBe('ฉัน');
});
