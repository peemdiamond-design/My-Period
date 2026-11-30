import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import type { CourseBusy, SyncPlan, Timetable } from './model';

export const EMPTY_TIMETABLE: Timetable = { semester: null, courses: {}, archived: [] };
const ref = (uid: string) => doc(db, 'users', uid, 'private', 'timetable');
/** Firestore rejects undefined; strip it. */
const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export const timetableRepo = {
  watch(uid: string, cb: (t: Timetable) => void) {
    return onSnapshot(ref(uid), (s) => cb({ ...EMPTY_TIMETABLE, ...((s.data() as Partial<Timetable>) ?? {}) }), (e) => { console.warn('timetable listener failed', e); cb(EMPTY_TIMETABLE); });
  },
  /** Whole-document write: courses are maps, so a merge could not delete removed sessions. */
  save(uid: string, t: Timetable) { return setDoc(ref(uid), clean(t)); },
};

export function useTimetable(): { timetable: Timetable; loaded: boolean } {
  const { user } = useAuth();
  const [state, setState] = useState<{ timetable: Timetable; loaded: boolean }>({ timetable: EMPTY_TIMETABLE, loaded: false });
  useEffect(() => {
    if (!user) return;
    return timetableRepo.watch(user.uid, (timetable) => setState({ timetable, loaded: true }));
  }, [user]);
  return state;
}

export async function applySync(plan: SyncPlan, deps: { put(id: string, item: CourseBusy): Promise<unknown>; remove(id: string): Promise<unknown> }) {
  for (const [id, item] of [...plan.add, ...plan.update]) await deps.put(id, item);
  for (const id of plan.remove) await deps.remove(id);
  return { added: plan.add.length, updated: plan.update.length, removed: plan.remove.length };
}
