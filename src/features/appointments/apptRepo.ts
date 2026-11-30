import { addDoc, collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../../lib/firebase';
import { useCouple } from '../couple/CoupleProvider';
import type { Appt } from './status';

const col = (cid: string) => collection(db, 'couples', cid, 'appointments');
const clean = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));

export const apptRepo = {
  watch(cid: string, cb: (list: Appt[]) => void) {
    return onSnapshot(col(cid), (s) => cb(s.docs.map((d) => ({ ...(d.data() as Omit<Appt, 'id'>), id: d.id }))));
  },
  create(cid: string, a: Omit<Appt, 'id'>) { return addDoc(col(cid), clean(a)); },
  /** Writes the full next state produced by transition(). */
  apply(cid: string, next: Appt) {
    const { id, ...data } = next;
    return setDoc(doc(col(cid), id), clean(data));
  },
};

export function useAppointments(): Appt[] {
  const { couple } = useCouple();
  const [list, setList] = useState<Appt[]>([]);
  useEffect(() => {
    if (!couple) { setList([]); return; }
    return apptRepo.watch(couple.id, setList);
  }, [couple]);
  return list;
}
