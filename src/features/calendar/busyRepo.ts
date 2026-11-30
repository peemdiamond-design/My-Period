import { addDoc, arrayUnion, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../../lib/firebase';
import { useCouple } from '../couple/CoupleProvider';
import type { BusyItem } from './recurrence';

const col = (cid: string) => collection(db, 'couples', cid, 'busy');
type NewBusy = Omit<BusyItem, 'id'>;

/** Firestore rejects undefined values; strip them. */
const clean = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));

export const busyRepo = {
  watch(cid: string, cb: (items: BusyItem[]) => void) {
    return onSnapshot(col(cid), (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as NewBusy) }))));
  },
  add(cid: string, item: NewBusy) { return addDoc(col(cid), clean(item)); },
  update(cid: string, id: string, patch: Partial<NewBusy>) { return updateDoc(doc(col(cid), id), clean(patch)); },
  remove(cid: string, id: string) { return deleteDoc(doc(col(cid), id)); },
  excludeDate(cid: string, id: string, date: string) { return updateDoc(doc(col(cid), id), { exceptions: arrayUnion(date) }); },
};

export function useBusy(): BusyItem[] {
  const { couple } = useCouple();
  const [items, setItems] = useState<BusyItem[]>([]);
  useEffect(() => {
    if (!couple) { setItems([]); return; }
    return busyRepo.watch(couple.id, setItems);
  }, [couple]);
  return items;
}
