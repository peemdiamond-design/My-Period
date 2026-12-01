import { vi } from 'vitest';
const updateDoc = vi.fn(async () => {});
vi.mock('firebase/firestore', () => ({ doc: (_db: unknown, ...p: string[]) => p.join('/'), updateDoc: (...a: unknown[]) => updateDoc(...(a as [])) }));
vi.mock('../../lib/firebase', () => ({ db: {} }));
const { pingLastSeen } = await import('./lastSeen');

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), clear: () => store.clear() });
beforeEach(() => { store.clear(); updateDoc.mockClear(); });

test('pings once per Bangkok day and build', async () => {
  const t = Date.UTC(2026, 11, 1, 3);
  expect(await pingLastSeen('A', t, 7)).toBe(true);
  expect(updateDoc).toHaveBeenCalledWith('users/A', { lastSeenDay: '2026-12-01', appBuild: 7 });
  expect(await pingLastSeen('A', t + 3600_000, 7)).toBe(false);
  expect(await pingLastSeen('A', t + 3600_000, 8)).toBe(true);   // new build reported the same day
  expect(await pingLastSeen('A', t + 24 * 3600_000, 8)).toBe(true);
  expect(updateDoc).toHaveBeenCalledTimes(3);
});

test('a failed write is retried next time', async () => {
  updateDoc.mockRejectedValueOnce(new Error('offline'));
  expect(await pingLastSeen('A', 0, 1)).toBe(false);
  expect(await pingLastSeen('A', 0, 1)).toBe(true);
});
