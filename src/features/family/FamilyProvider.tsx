import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { familyRepo } from './familyRepo';
import type { Family } from './model';

type FamilyCtx = { families: Family[]; loading: boolean; byId: (fid: string | undefined) => Family | null };
const Ctx = createContext<FamilyCtx | null>(null);

export function FamilyProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!user) return;
    return familyRepo.watchMine(user.uid, (l) => { setFamilies(l); setLoading(false); });
  }, [user]);
  // Keep my card on each family current.
  useEffect(() => {
    if (!user || !profile) return;
    for (const f of families) {
      if (f.names?.[user.uid] !== profile.nickname || (f.photos?.[user.uid] ?? null) !== profile.photoURL) {
        familyRepo.updateMyCard(f.id, user.uid, profile.nickname, profile.photoURL).catch(() => {});
      }
    }
  }, [user, profile, families]);
  const value = useMemo<FamilyCtx>(() => ({ families, loading, byId: (fid) => families.find((f) => f.id === fid) ?? null }), [families, loading]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFamilies(): FamilyCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFamilies outside FamilyProvider');
  return v;
}

/** Everyone I share a family with (not me). */
export function useFamilyViewers(): string[] {
  const { user } = useAuth();
  const { families } = useFamilies();
  return useMemo(() => [...new Set(families.flatMap((f) => f.members))].filter((m) => m !== user?.uid).sort(), [families, user]);
}

const MODE_KEY = 'ff_mode';
/** Last mode used on this device: 'couple' or a family id. */
export function readMode(): string { try { return localStorage.getItem(MODE_KEY) ?? 'couple'; } catch { return 'couple'; } }
export function saveMode(m: string) { try { localStorage.setItem(MODE_KEY, m); } catch { /* blocked */ } }
