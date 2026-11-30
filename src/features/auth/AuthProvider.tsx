import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut, type User } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { profileRepo } from './profileRepo';
import type { Profile } from './profile';

type AuthCtx = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};
const Ctx = createContext<AuthCtx | null>(null);

export function authErrorText(code: string): string {
  const host = typeof location !== 'undefined' ? location.hostname : 'เว็บไซต์นี้';
  const map: Record<string, string> = {
    'auth/unauthorized-domain': `โดเมน ${host} ยังไม่ได้รับอนุญาตให้ล็อกอิน`,
    'auth/operation-not-allowed': 'ยังไม่ได้เปิดการล็อกอินด้วย Google',
    'auth/network-request-failed': 'ไม่มีอินเทอร์เน็ต ลองใหม่อีกครั้งเมื่อออนไลน์',
  };
  return map[code] ?? `ล็อกอินไม่สำเร็จ (${code}) ลองใหม่อีกครั้ง`;
}

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getRedirectResult(auth).catch((e) => setError(authErrorText(e.code)));
    let unsubProfile: (() => void) | undefined;
    const unsub = onAuthStateChanged(auth, async (u) => {
      unsubProfile?.();
      setUser(u);
      if (!u) { setProfile(null); setLoading(false); return; }
      try {
        const p = await profileRepo.ensure(u.uid, u);
        setProfile(p);
        unsubProfile = profileRepo.watch(u.uid, setProfile, u);
      } catch (e) {
        setError(authErrorText((e as { code?: string }).code ?? 'unknown'));
      } finally {
        setLoading(false);
      }
    });
    return () => { unsub(); unsubProfile?.(); };
  }, []);

  const value = useMemo<AuthCtx>(() => ({
    user, profile, loading, error,
    async signIn() {
      setError(null);
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        const code = (e as { code?: string }).code ?? 'unknown';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          await signInWithRedirect(auth, provider);
          return;
        }
        if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') setError(authErrorText(code));
      }
    },
    async signOut() { await fbSignOut(auth); },
  }), [user, profile, loading, error]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
