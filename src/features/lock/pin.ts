export type LockConfig = { salt: string; hash: string; after: 0 | 60 | 300; bioId?: string };
export const LOCK_KEY = 'ff_lock';

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
export const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export { b64 };

export async function hashPin(pin: string, salt: string): Promise<string> {
  return b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`)));
}

export async function verifyPin(pin: string, cfg: { salt: string; hash: string }): Promise<boolean> {
  return (await hashPin(pin, cfg.salt)) === cfg.hash;
}

export const newSalt = (): string => b64(crypto.getRandomValues(new Uint8Array(16)));

export function readLock(): LockConfig | null {
  try { const v = localStorage.getItem(LOCK_KEY); return v ? (JSON.parse(v) as LockConfig) : null; } catch { return null; }
}
export function writeLock(cfg: LockConfig | null) {
  try { if (cfg) localStorage.setItem(LOCK_KEY, JSON.stringify(cfg)); else localStorage.removeItem(LOCK_KEY); } catch { /* storage blocked */ }
}

/** Wrong-PIN lockout, kept in localStorage so a reload doesn't reset it. */
export type Lockout = { fails: number; until: number; rounds: number };
const LOCKOUT_KEY = 'ff_lock_fails';
const MAX_WAIT = 15 * 60_000;

export function registerFailure(s: Lockout, now: number): Lockout {
  const fails = s.fails + 1;
  if (fails < 5) return { ...s, fails };
  const wait = Math.min(30_000 * 2 ** s.rounds, MAX_WAIT);
  return { fails: 0, until: now + wait, rounds: s.rounds + 1 };
}

export const lockedFor = (s: Lockout, now: number): number => Math.max(0, s.until - now);

export function readLockout(): Lockout {
  try { const v = JSON.parse(localStorage.getItem(LOCKOUT_KEY) || 'null'); if (v && typeof v.fails === 'number') return v; } catch { /* blocked */ }
  return { fails: 0, until: 0, rounds: 0 };
}

export function writeLockout(s: Lockout | null) {
  try { if (s) localStorage.setItem(LOCKOUT_KEY, JSON.stringify(s)); else localStorage.removeItem(LOCKOUT_KEY); } catch { /* blocked */ }
}
