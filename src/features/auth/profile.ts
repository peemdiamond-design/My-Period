import type { ThemeMode } from '../theme/resolveTheme';

export type WakeWindow = { start: string; end: string };

export type Profile = {
  displayName: string;
  nickname: string;
  photoURL: string | null;
  coupleId: string | null;
  cycleEnabled: boolean;
  /** True once we've asked whether they want to track their cycle. */
  cycleAsked: boolean;
  /** Which phone notifications to send (only used once a device opted in). */
  notify?: { appts: boolean; us: boolean; cycle: boolean; details: boolean } & Partial<Record<'mood' | 'fEvents' | 'fChores' | 'fShopping' | 'fPresence' | 'fDates' | 'fBoard' | 'fPantry', boolean>>;
  /** Mood emoji swaps: { [moodId]: emoji } (see features/mood). */
  moodEmoji?: Record<string, string>;
  /** 'people' once my busy times were moved to people/{uid}/busy (see busyRepo.migrateFromCouple). */
  busyHome?: 'people';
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
    cycleAsked: false,
    theme: 'system',
    wakeWindow: { ...DEFAULT_WAKE },
  };
}

export const PROFILE_KEYS: (keyof Profile)[] = ['displayName', 'nickname', 'photoURL', 'coupleId', 'cycleEnabled', 'cycleAsked', 'theme', 'wakeWindow'];

export const shouldAskCycle = (p: Profile): boolean => !p.cycleEnabled && !p.cycleAsked;
