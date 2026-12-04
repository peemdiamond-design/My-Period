import { collection, doc, getDoc, onSnapshot, query, serverTimestamp, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { checkInvite, generateCode, INVITE_TTL_MS } from './inviteCode';
import { pickActiveCouple } from './pickCouple';
import type { MoodEntry } from '../mood/moods';

export type Couple = {
  id: string;
  members: [string, string];
  names: Record<string, string>;
  photos: Record<string, string | null>;
  since: string | null;
  status: 'active' | 'ended';
  /** Mood emoji per member (moods.{uid}); raw, read it with readEntry(). */
  moods?: Record<string, unknown>;
};

type InviteDoc = { from: string; name: string; photo: string | null; expiresAt: Timestamp };

export class InviteError extends Error {}

export const coupleRepo = {
  /** One live invite per user: the previous one is deleted when a new one is made. */
  async createInvite(uid: string, name: string, photo: string | null): Promise<{ code: string; expiresAt: number }> {
    const code = generateCode();
    const expiresAt = Date.now() + INVITE_TTL_MS;
    const prev = (await getDoc(doc(db, 'users', uid))).data()?.pendingInvite as string | undefined;
    const b = writeBatch(db);
    if (prev) b.delete(doc(db, 'invites', prev));
    b.set(doc(db, 'invites', code), { from: uid, name, photo, expiresAt: Timestamp.fromMillis(expiresAt), createdAt: serverTimestamp() });
    b.update(doc(db, 'users', uid), { pendingInvite: code });
    await b.commit();
    return { code, expiresAt };
  },

  async redeem(code: string, me: { uid: string; name: string; photo: string | null; coupleId: string | null }): Promise<string> {
    const snap = await getDoc(doc(db, 'invites', code));
    const inv = snap.exists() ? (snap.data() as InviteDoc) : null;
    const res = checkInvite(inv && { from: inv.from, expiresAt: inv.expiresAt.toMillis() }, me.uid, me.coupleId, Date.now());
    if (res !== 'ok') throw new InviteError(res);
    // The couple id is the invite code, so rules can tie the invite's deletion to this exact couple.
    const coupleRef = doc(db, 'couples', code);
    const b = writeBatch(db);
    b.set(coupleRef, {
      members: [inv!.from, me.uid],
      inviteCode: code,
      names: { [inv!.from]: inv!.name, [me.uid]: me.name },
      photos: { [inv!.from]: inv!.photo, [me.uid]: me.photo },
      since: null,
      status: 'active',
      createdAt: serverTimestamp(),
    });
    // My own outstanding invite must not create a second couple later.
    const myPending = (await getDoc(doc(db, 'users', me.uid))).data()?.pendingInvite as string | undefined;
    if (myPending && myPending !== code) b.delete(doc(db, 'invites', myPending));
    b.update(doc(db, 'users', me.uid), { coupleId: coupleRef.id, pendingInvite: null });
    b.delete(doc(db, 'invites', code));
    await b.commit();
    return coupleRef.id;
  },

  /** Calls back with the active couple; any duplicate active couples are passed as extras to be ended. */
  watchActive(uid: string, cb: (c: Couple | null, extras: string[]) => void) {
    const q = query(collection(db, 'couples'), where('members', 'array-contains', uid), where('status', '==', 'active'));
    return onSnapshot(q, (s) => {
      const list = s.docs.map((d) => {
        const data = d.data() as Omit<Couple, 'id'> & { createdAt?: Timestamp };
        return { ...data, id: d.id, createdAt: data.createdAt ? data.createdAt.toMillis() : Number.NaN };
      });
      const { keep, extras } = pickActiveCouple(list);
      cb(keep, extras.map((e) => e.id));
    }, (e) => { console.warn('couple listener failed', e); cb(null, []); });
  },

  /** Ends a duplicate couple without touching my profile. */
  endDuplicate(coupleId: string, uid: string) {
    return updateDoc(doc(db, 'couples', coupleId), { status: 'ended', endedBy: uid, endedAt: serverTimestamp() });
  },

  /** Ends the couple and stops sharing my cycle summary with the ex-partner. */
  async leave(coupleId: string, uid: string) {
    const b = writeBatch(db);
    b.delete(doc(db, 'couples', coupleId, 'cycleShare', uid));
    b.update(doc(db, 'couples', coupleId), { status: 'ended', endedBy: uid, endedAt: serverTimestamp() });
    b.update(doc(db, 'users', uid), { coupleId: null });
    await b.commit();
  },

  setSince(coupleId: string, key: string | null) {
    return updateDoc(doc(db, 'couples', coupleId), { since: key });
  },

  /** Sets my mood; moodAt lets the notifier find couples whose mood changed since its last run. */
  setMyMood(coupleId: string, uid: string, entry: MoodEntry) {
    return updateDoc(doc(db, 'couples', coupleId), { [`moods.${uid}`]: entry, moodAt: entry.at });
  },

  /** Keeps my name/photo on the couple doc current. */
  updateMyCard(coupleId: string, uid: string, name: string, photo: string | null) {
    return updateDoc(doc(db, 'couples', coupleId), { [`names.${uid}`]: name, [`photos.${uid}`]: photo });
  },
};
