import { addDoc, collection, deleteDoc, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc, Timestamp, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { useCouple } from '../couple/CoupleProvider';
import type { Agreement } from './agreements';
import { mergeComplaints, type Complaint } from './complaints';

const sub = (cid: string, name: string) => collection(db, 'couples', cid, name);
const clean = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));

type ComplaintDoc = Omit<Complaint, 'id' | 'deliverAt'> & { deliverAt: Timestamp };
const fromComplaint = (id: string, d: ComplaintDoc): Complaint => ({ ...d, id, deliverAt: d.deliverAt.toMillis() });

export type Reply = { id: string; author: string; text: string; createdAt: number };
export type Thanks = { id: string; author: string; text: string; createdAt: number };

export const usRepo = {
  /**
   * My own complaints (any time) + everything already delivered. The delivered query is time-bound
   * (rules only allow deliverAt <= request.time), so callers re-subscribe periodically. If the device
   * clock runs fast and the query is rejected, retry once with a wider margin.
   */
  watchComplaints(cid: string, me: string, cb: (list: Complaint[]) => void, marginMs = 5000) {
    let mine: Complaint[] = [], delivered: Complaint[] = [];
    let u2: (() => void) | undefined;
    const emit = () => cb(mergeComplaints(mine, delivered));
    const u1 = onSnapshot(query(sub(cid, 'complaints'), where('author', '==', me)), (s) => { mine = s.docs.map((d) => fromComplaint(d.id, d.data() as ComplaintDoc)); emit(); },
      (e) => console.warn('own complaints listener failed', e));
    const listenDelivered = (margin: number) => {
      u2 = onSnapshot(query(sub(cid, 'complaints'), where('deliverAt', '<=', Timestamp.fromMillis(Date.now() - margin))),
        (s) => { delivered = s.docs.map((d) => fromComplaint(d.id, d.data() as ComplaintDoc)); emit(); },
        (e) => { console.warn('delivered complaints listener failed', e); if (margin < 120_000) listenDelivered(120_000); });
    };
    listenDelivered(marginMs);
    return () => { u1(); u2?.(); };
  },
  /** One-off read with the same two rule-provable queries (used by export). */
  async readComplaints(cid: string, me: string): Promise<Complaint[]> {
    const [a, b] = await Promise.all([
      getDocs(query(sub(cid, 'complaints'), where('author', '==', me))),
      getDocs(query(sub(cid, 'complaints'), where('deliverAt', '<=', Timestamp.fromMillis(Date.now() - 120_000)))),
    ]);
    const map = (s: typeof a) => s.docs.map((d) => fromComplaint(d.id, d.data() as ComplaintDoc));
    return mergeComplaints(map(a), map(b));
  },
  addComplaint(cid: string, c: Omit<Complaint, 'id'>) {
    return addDoc(sub(cid, 'complaints'), { ...clean({ ...c, deliverAt: 0 }), deliverAt: Timestamp.fromMillis(c.deliverAt) });
  },
  cancelComplaint(cid: string, id: string) { return deleteDoc(doc(sub(cid, 'complaints'), id)); },
  ack(cid: string, id: string) { return updateDoc(doc(sub(cid, 'complaints'), id), { ackAt: Date.now() }); },
  setResolvedBy(cid: string, id: string, resolvedBy: string[]) { return updateDoc(doc(sub(cid, 'complaints'), id), { resolvedBy }); },
  watchReplies(cid: string, complaintId: string, cb: (r: Reply[]) => void) {
    return onSnapshot(query(collection(db, 'couples', cid, 'complaints', complaintId, 'replies'), orderBy('createdAt')), (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reply, 'id'>) }))));
  },
  reply(cid: string, complaintId: string, author: string, text: string) {
    return addDoc(collection(db, 'couples', cid, 'complaints', complaintId, 'replies'), { author, text, createdAt: Date.now() });
  },

  watchAgreements(cid: string, cb: (a: Agreement[]) => void) {
    return onSnapshot(sub(cid, 'agreements'), (s) => cb(s.docs.map((d) => ({ ...(d.data() as Omit<Agreement, 'id'>), id: d.id }))));
  },
  // updatedAt lets the notifier find agreements that changed since its last run.
  addAgreement(cid: string, a: Omit<Agreement, 'id'>) { return addDoc(sub(cid, 'agreements'), clean({ ...a, updatedAt: Date.now() })); },
  saveAgreement(cid: string, a: Agreement) { const { id, ...data } = a; return setDoc(doc(sub(cid, 'agreements'), id), clean({ ...data, updatedAt: Date.now() })); },

  watchThanks(cid: string, cb: (t: Thanks[]) => void) {
    return onSnapshot(query(sub(cid, 'thanks'), orderBy('createdAt', 'desc'), limit(50)), (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Thanks, 'id'>) }))));
  },
  addThanks(cid: string, author: string, text: string) { return addDoc(sub(cid, 'thanks'), { author, text, createdAt: Date.now() }); },
};

/** Re-subscribes every 20 s so new and newly-delivered complaints show up for the partner. */
export function useComplaints(): Complaint[] {
  const { user } = useAuth();
  const { couple } = useCouple();
  const [list, setList] = useState<Complaint[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setTick((n) => n + 1), 20_000); return () => window.clearInterval(t); }, []);
  useEffect(() => {
    if (!couple || !user) { setList([]); return; }
    return usRepo.watchComplaints(couple.id, user.uid, setList);
  }, [couple, user, tick]);
  return list;
}

export function useAgreements(): Agreement[] {
  const { couple } = useCouple();
  const [list, setList] = useState<Agreement[]>([]);
  useEffect(() => { if (!couple) { setList([]); return; } return usRepo.watchAgreements(couple.id, setList); }, [couple]);
  return list;
}

export function useThanks(): Thanks[] {
  const { couple } = useCouple();
  const [list, setList] = useState<Thanks[]>([]);
  useEffect(() => { if (!couple) { setList([]); return; } return usRepo.watchThanks(couple.id, setList); }, [couple]);
  return list;
}
