import type { ThemeMode } from '../theme/resolveTheme';

export type WakeWindow = { start: string; end: string };

export type Profile = {
  displayName: string;
  nickname: string;
  photoURL: string | null;
  coupleId: string | null;
  cycleEnabled: boolean;
  theme: ThemeMode;
  wakeWindow: WakeWindow;
};

export const DEFAULT_WAKE: WakeWindow = { start: '08:00', end: '24:00' };

export function newProfile(user: { displayName?: string | null; photoURL?: string | null }): Profile {
  const displayName = user.displayName?.trim() || '';
  return {
    displayName,
    nickname: displayName.split(/\s+/)[0] || 'ฉัน',
    photoURL: user.photoURL ?? null,
    coupleId: null,
    cycleEnabled: false,
    theme: 'system',
    wakeWindow: { ...DEFAULT_WAKE },
  };
}

export const PROFILE_KEYS: (keyof Profile)[] = ['displayName', 'nickname', 'photoURL', 'coupleId', 'cycleEnabled', 'theme', 'wakeWindow'];
