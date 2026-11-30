import { checkInvite, CODE_ALPHABET, generateCode, normalizeCode } from './inviteCode';

test('codes use the safe alphabet and length 6', () => {
  for (let i = 0; i < 50; i++) expect(generateCode()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  expect(CODE_ALPHABET).toBe('ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
});

test('generateCode is driven by the random source', () => {
  expect(generateCode(() => 0)).toBe('AAAAAA');
  expect(generateCode(() => 0.9999)).toBe('999999');
});

test('normalize', () => {
  expect(normalizeCode(' 7k2q·m9 ')).toBe('7K2QM9');
  expect(normalizeCode('7k2-qm9')).toBe('7K2QM9');
});

test('invite checks', () => {
  const inv = { from: 'A', expiresAt: 1_000 };
  expect(checkInvite(inv, 'B', null, 999)).toBe('ok');
  expect(checkInvite(inv, 'B', null, 1_001)).toBe('expired');
  expect(checkInvite(inv, 'A', null, 999)).toBe('self');
  expect(checkInvite(inv, 'B', 'c1', 999)).toBe('already_paired');
  expect(checkInvite(null, 'B', null, 999)).toBe('missing');
});
