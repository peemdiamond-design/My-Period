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
