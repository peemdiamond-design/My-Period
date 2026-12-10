import { addDoc, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { profileRepo } from '../auth/profileRepo';
import { useCouple } from '../couple/CoupleProvider';
import { splitForStorage, withPrivateTitles } from './privateTitles';
import type { BusyItem } from './recurrence';

/**
 * Busy times live with the person (people/{uid}/busy), not with a couple or family, so every
 * group they belong to sees the same items. Who may read them is people/{uid}.viewers, which the
 * owner keeps in step with their groups (see syncViewers).
 */
const col = (uid: string) => collection(db, 'people', uid, 'busy');
const personRef = (uid: string) => doc(db, 'people', uid);
const titlesRef = (uid: string) => doc(db, 'users', uid, 'private', 'busyTitles');
type NewBusy = Omit<BusyItem, 'id'>;

/** Firestore rejects undefined values; strip them. */
const clean = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));

async function storeTitle(uid: string, id: string, title: string | undefined) {
  await setDoc(titlesRef(uid), { [id]: title ?? deleteField() }, { merge: true });
}

export const busyRepo = {
  /** One person's items. Retries a few times when not (yet) allowed, e.g. before the owner shared them. */
  watch(uid: string, cb: (items: BusyItem[]) => void) {
    let stop: (() => void) | undefined, tries = 0, t: number | undefined, dead = false;
    const listen = () => {
      stop = onSnapshot(col(uid), (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as NewBusy) }))), (e) => {
        console.warn('busy listener failed', e);
        cb([]);
        if (!dead && tries++ < 5) t = window.setTimeout(listen, 15_000 * tries);
      });
    };
    listen();
    return () => { dead = true; window.clearTimeout(t); stop?.(); };
  },
  async add(uid: string, item: NewBusy) {
    const { shared, privateTitle } = splitForStorage(item);
    const ref = await addDoc(col(uid), clean(shared));
    if (privateTitle) await storeTitle(uid, ref.id, privateTitle);
    return ref;
  },
  /** Create or replace at a fixed id (timetable sync uses deterministic ids). */
  async put(uid: string, id: string, item: NewBusy) {
    const { shared, privateTitle } = splitForStorage(item);
    await setDoc(doc(col(uid), id), clean(shared));
    await storeTitle(uid, id, privateTitle);
  },
  async update(uid: string, id: string, item: NewBusy) {
    const { shared, privateTitle } = splitForStorage(item);
    await updateDoc(doc(col(uid), id), clean(shared));
    await storeTitle(uid, id, privateTitle);
  },
  async remove(uid: string, id: string) {
    await deleteDoc(doc(col(uid), id));
    await storeTitle(uid, id, undefined);
  },
  excludeDate(uid: string, id: string, date: string) { return updateDoc(doc(col(uid), id), { exceptions: arrayUnion(date) }); },
  async readMine(uid: string): Promise<BusyItem[]> {
    return (await getDocs(col(uid))).docs.map((d) => ({ id: d.id, ...(d.data() as NewBusy) }));
  },

  /** Writes people/{uid}.viewers when it differs (sorted, unique, without me). Returns true if written. */
  async syncViewers(uid: string, viewers: string[]): Promise<boolean> {
    const want = [...new Set(viewers.filter((v) => v && v !== uid))].sort();
    const have = ((await getDoc(personRef(uid))).data()?.viewers ?? []) as string[];
    if (have.length === want.length && have.every((v, i) => v === want[i])) return false;
    await setDoc(personRef(uid), { viewers: want });
    return true;
  },

  /**
   * One-time move of my items from couples/{cid}/busy to people/{uid}/busy (same ids), then the old
   * copies are deleted so nothing shows twice. Safe to run again.
   */
  async migrateFromCouple(uid: string, cid: string | null): Promise<number> {
    let moved = 0;
    if (cid) {
      const old = await getDocs(query(collection(db, 'couples', cid, 'busy'), where('owner', '==', uid)));
      for (let i = 0; i < old.docs.length; i += 200) {
        const b = writeBatch(db);
        for (const d of old.docs.slice(i, i + 200)) { b.set(doc(col(uid), d.id), d.data()); b.delete(d.ref); moved++; }
        await b.commit();
      }
    }
    await profileRepo.update(uid, { busyHome: 'people' });
    return moved;
  },
};

/** Busy items of the given people (default: me and my partner), with my private titles filled in. */
export function useBusy(members?: string[]): BusyItem[] {
  const { user } = useAuth();
  const { partnerId } = useCouple();
  const ids = useMemo(() => (members ?? [user?.uid, partnerId]).filter((x): x is string => !!x).sort(), [members, user, partnerId]);
  const key = ids.join(',');
  const [byOwner, setByOwner] = useState<Record<string, BusyItem[]>>({});
  const [titles, setTitles] = useState<Record<string, string>>({});
  useEffect(() => {
    setByOwner({});
    const stops = ids.map((id) => busyRepo.watch(id, (items) => setByOwner((m) => ({ ...m, [id]: items }))));
    return () => stops.forEach((s) => s());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!user) return;
    return onSnapshot(titlesRef(user.uid), (s) => setTitles((s.data() ?? {}) as Record<string, string>), () => setTitles({}));
  }, [user]);
  return useMemo(() => {
    const items = ids.flatMap((id) => byOwner[id] ?? []);
    return user ? withPrivateTitles(items, user.uid, titles) : items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byOwner, titles, user, key]);
}
