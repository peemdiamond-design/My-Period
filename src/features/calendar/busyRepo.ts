import { addDoc, arrayUnion, collection, deleteDoc, deleteField, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { useCouple } from '../couple/CoupleProvider';
import { splitForStorage, withPrivateTitles } from './privateTitles';
import type { BusyItem } from './recurrence';

const col = (cid: string) => collection(db, 'couples', cid, 'busy');
const titlesRef = (uid: string) => doc(db, 'users', uid, 'private', 'busyTitles');
type NewBusy = Omit<BusyItem, 'id'>;

/** Firestore rejects undefined values; strip them. */
const clean = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));

async function storeTitle(uid: string, id: string, title: string | undefined) {
  await setDoc(titlesRef(uid), { [id]: title ?? deleteField() }, { merge: true });
}

export const busyRepo = {
  watch(cid: string, cb: (items: BusyItem[]) => void) {
    return onSnapshot(col(cid), (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as NewBusy) }))), (e) => console.warn('busy listener failed', e));
  },
  async add(cid: string, item: NewBusy) {
    const { shared, privateTitle } = splitForStorage(item);
    const ref = await addDoc(col(cid), clean(shared));
    if (privateTitle) await storeTitle(item.owner, ref.id, privateTitle);
    return ref;
  },
  /** Create or replace at a fixed id (timetable sync uses deterministic ids). */
  async put(cid: string, id: string, item: NewBusy) {
    const { shared, privateTitle } = splitForStorage(item);
    await setDoc(doc(col(cid), id), clean(shared));
    await storeTitle(item.owner, id, privateTitle);
  },
  async update(cid: string, id: string, item: NewBusy) {
    const { shared, privateTitle } = splitForStorage(item);
    await updateDoc(doc(col(cid), id), clean(shared));
    await storeTitle(item.owner, id, privateTitle);
  },
  async remove(cid: string, id: string, owner: string) {
    await deleteDoc(doc(col(cid), id));
    await storeTitle(owner, id, undefined);
  },
  excludeDate(cid: string, id: string, date: string) { return updateDoc(doc(col(cid), id), { exceptions: arrayUnion(date) }); },
};

export function useBusy(): BusyItem[] {
  const { user } = useAuth();
  const { couple } = useCouple();
  const [items, setItems] = useState<BusyItem[]>([]);
  const [titles, setTitles] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!couple) { setItems([]); return; }
    return busyRepo.watch(couple.id, setItems);
  }, [couple]);
  useEffect(() => {
    if (!user) return;
    return onSnapshot(titlesRef(user.uid), (s) => setTitles((s.data() ?? {}) as Record<string, string>), () => setTitles({}));
  }, [user]);
  return useMemo(() => (user ? withPrivateTitles(items, user.uid, titles) : items), [items, titles, user]);
}
