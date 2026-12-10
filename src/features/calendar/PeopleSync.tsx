import { useEffect } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useCouple } from '../couple/CoupleProvider';
import { busyRepo } from './busyRepo';

/**
 * Keeps people/{uid}.viewers equal to everyone I share a group with, and moves my busy times out of
 * the couple once (busyHome). Renders nothing.
 */
export function PeopleSync({ extraViewers = [] }: { extraViewers?: string[] }) {
  const { user, profile } = useAuth();
  const { couple, loading } = useCouple();
  const viewers = [...(couple?.members ?? []), ...extraViewers].filter((m) => m !== user?.uid).sort().join(',');
  useEffect(() => {
    if (!user || loading) return;
    void busyRepo.syncViewers(user.uid, viewers ? viewers.split(',') : []).catch((e) => console.warn('viewers sync failed', e));
  }, [user, loading, viewers]);
  useEffect(() => {
    if (!user || !profile || loading || profile.busyHome === 'people') return;
    void busyRepo.migrateFromCouple(user.uid, couple?.id ?? null).catch((e) => console.warn('busy move failed', e));
  }, [user, profile, loading, couple]);
  return null;
}
