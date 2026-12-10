import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { isDateKey } from '../../lib/dates';
import { DEFAULT_WAKE, newProfile, type Profile } from './profile';

const ref = (uid: string) => doc(db, 'users', uid);

export function fromDoc(data: Record<string, unknown> | undefined, fallback: Profile): Profile {
  const d = data ?? {};
  return {
    displayName: (d.displayName as string) ?? fallback.displayName,
    nickname: (d.nickname as string) || fallback.nickname,
    photoURL: (d.photoURL as string | null) ?? fallback.photoURL,
    coupleId: (d.coupleId as string | null) ?? null,
    cycleEnabled: (d.cycleEnabled as boolean) ?? fallback.cycleEnabled,
    cycleAsked: (d.cycleAsked as boolean) ?? fallback.cycleAsked,
    notify: d.notify as Profile['notify'],
    theme: (d.theme as Profile['theme']) ?? 'system',
    wakeWindow: (d.wakeWindow as Profile['wakeWindow']) ?? { ...DEFAULT_WAKE },
    ...(d.moodEmoji && typeof d.moodEmoji === 'object' ? { moodEmoji: d.moodEmoji as Record<string, string> } : {}),
    ...(d.busyHome === 'people' ? { busyHome: 'people' as const } : {}),
  };
}

export const profileRepo = {
  /** Creates the profile fields on first sign-in; leaves existing ones alone. */
  async ensure(uid: string, user: { displayName?: string | null; photoURL?: string | null }): Promise<Profile> {
    const snap = await getDoc(ref(uid));
    const data = snap.data() as Record<string, unknown> | undefined;
    const base = newProfile(user);
    if (data && 'nickname' in data) return fromDoc(data, base);
    const hasLegacyCycle = !!data && Object.keys(data).some(isDateKey);
    const created: Profile = { ...base, cycleEnabled: hasLegacyCycle, cycleAsked: hasLegacyCycle };
    await setDoc(ref(uid), created, { merge: true });
    return created;
  },
  update(uid: string, patch: Partial<Profile>) {
    return updateDoc(ref(uid), patch);
  },
  watch(uid: string, cb: (p: Profile) => void, user: { displayName?: string | null; photoURL?: string | null }) {
    const base = newProfile(user);
    return onSnapshot(ref(uid), (s) => cb(fromDoc(s.data() as Record<string, unknown> | undefined, base)));
  },
};
