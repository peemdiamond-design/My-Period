import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { profileRepo } from '../auth/profileRepo';
import { coupleRepo, type Couple } from './coupleRepo';

type CoupleCtx = { couple: Couple | null; partnerId: string | null; partnerName: string; loading: boolean };
const Ctx = createContext<CoupleCtx | null>(null);

export function CoupleProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [couple, setCouple] = useState<Couple | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    return coupleRepo.watchActive(user.uid, (c, extras) => {
      setCouple(c); setLoading(false);
      extras.forEach((id) => coupleRepo.endDuplicate(id, user.uid).catch(() => {}));
    });
  }, [user]);

  // Keep users/{uid}.coupleId in step with the active couple (the inviter learns about the pairing here).
  useEffect(() => {
    if (!user || !profile || loading) return;
    const id = couple?.id ?? null;
    if (profile.coupleId !== id) profileRepo.update(user.uid, { coupleId: id }).catch(() => {});
  }, [user, profile, couple, loading]);

  // Keep my card on the couple doc current.
  useEffect(() => {
    if (!user || !profile || !couple) return;
    if (couple.names[user.uid] !== profile.nickname || (couple.photos[user.uid] ?? null) !== profile.photoURL) {
      coupleRepo.updateMyCard(couple.id, user.uid, profile.nickname, profile.photoURL).catch(() => {});
    }
  }, [user, profile, couple]);

  const value = useMemo<CoupleCtx>(() => {
    const partnerId = couple && user ? couple.members.find((m) => m !== user.uid) ?? null : null;
    return { couple, partnerId, partnerName: (partnerId && couple?.names[partnerId]) || 'แฟน', loading };
  }, [couple, user, loading]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCouple(): CoupleCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCouple outside CoupleProvider');
  return v;
}
