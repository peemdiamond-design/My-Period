import { useEffect, useState } from 'react';
import { deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { useCouple } from '../couple/CoupleProvider';
import { useCycle } from './CycleProvider';
import { buildShareSummary, type ShareSummary } from './shareSummary';

const shareRef = (cid: string, uid: string) => doc(db, 'couples', cid, 'cycleShare', uid);

/** Publishes my cycle summary to the couple whenever it changes (renders nothing). */
export function CycleShareSync() {
  const { user, profile } = useAuth();
  const { couple } = useCouple();
  const { model, settings, ready } = useCycle();

  useEffect(() => {
    if (!user || !profile || !couple || !ready) return;
    const level = profile.cycleEnabled ? settings.shareLevel : 'none';
    const s = buildShareSummary(model, level, profile.nickname, today());
    const t = window.setTimeout(() => {
      (s ? setDoc(shareRef(couple.id, user.uid), s) : deleteDoc(shareRef(couple.id, user.uid))).catch((e) => console.warn('share sync failed', e));
    }, 600);
    return () => window.clearTimeout(t);
  }, [user, profile, couple, model, settings.shareLevel, ready]);

  return null;
}

export function usePartnerCycle(): ShareSummary | null {
  const { couple, partnerId } = useCouple();
  const [s, setS] = useState<ShareSummary | null>(null);
  useEffect(() => {
    if (!couple || !partnerId) { setS(null); return; }
    return onSnapshot(shareRef(couple.id, partnerId), (sn) => setS(sn.exists() ? (sn.data() as ShareSummary) : null), () => setS(null));
  }, [couple, partnerId]);
  return s;
}
