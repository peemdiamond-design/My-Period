export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;

const cryptoRand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

export function generateCode(rand: () => number = cryptoRand): string {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return s;
}

export const normalizeCode = (input: string): string => input.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Shown as "7K2Q·M9". */
export const formatCode = (code: string): string => `${code.slice(0, 4)}·${code.slice(4)}`;

export type InviteCheck = 'ok' | 'missing' | 'expired' | 'self' | 'already_paired';

export function checkInvite(inv: { from: string; expiresAt: number } | null, me: string, myCoupleId: string | null, now: number): InviteCheck {
  if (!inv) return 'missing';
  if (inv.from === me) return 'self';
  if (myCoupleId) return 'already_paired';
  if (now > inv.expiresAt) return 'expired';
  return 'ok';
}

export const INVITE_ERROR_TH: Record<Exclude<InviteCheck, 'ok'>, string> = {
  missing: 'ไม่พบโค้ดนี้',
  expired: 'โค้ดหมดอายุแล้ว',
  self: 'ใช้โค้ดของตัวเองไม่ได้',
  already_paired: 'คุณจับคู่อยู่แล้ว',
};
