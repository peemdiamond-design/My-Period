import { hashPin, newSalt, verifyPin } from './pin';

test('pin hash is salted and verifiable', async () => {
  const h1 = await hashPin('1234', 's1');
  expect(h1).not.toBe(await hashPin('1234', 's2'));
  expect(await verifyPin('1234', { salt: 's1', hash: h1 })).toBe(true);
  expect(await verifyPin('0000', { salt: 's1', hash: h1 })).toBe(false);
});

test('salts are random and non-empty', () => {
  const a = newSalt(), b = newSalt();
  expect(a.length).toBeGreaterThan(10);
  expect(a).not.toBe(b);
});

import { lockedFor, registerFailure, type Lockout } from './pin';

test('five wrong PINs lock for 30s, and each further round doubles the wait (max 15 min)', () => {
  let s: Lockout = { fails: 0, until: 0, rounds: 0 };
  for (let i = 0; i < 4; i++) s = registerFailure(s, 1000);
  expect(lockedFor(s, 1000)).toBe(0);
  s = registerFailure(s, 1000);
  expect(lockedFor(s, 1000)).toBe(30_000);
  for (let i = 0; i < 5; i++) s = registerFailure(s, 40_000);
  expect(lockedFor(s, 40_000)).toBe(60_000);
  for (let r = 0; r < 10; r++) for (let i = 0; i < 5; i++) s = registerFailure(s, 0);
  expect(lockedFor(s, 0)).toBe(15 * 60_000);
});
