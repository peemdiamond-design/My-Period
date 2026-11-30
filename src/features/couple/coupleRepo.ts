import { collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { checkInvite, generateCode, INVITE_TTL_MS } from './inviteCode';

export type Couple = {
  id: string;
  members: [string, string];
  names: Record<string, string>;
  photos: Record<string, string | null>;
  since: string | null;
  status: 'active' | 'ended';
};

type InviteDoc = { from: string; name: string; photo: string | null; expiresAt: Timestamp };

export class InviteError extends Error {}

export const coupleRepo = {
  async createInvite(uid: string, name: string, photo: string | null): Promise<{ code: string; expiresAt: number }> {
    const code = generateCode();
    const expiresAt = Date.now() + INVITE_TTL_MS;
    await setDoc(doc(db, 'invites', code), { from: uid, name, photo, expiresAt: Timestamp.fromMillis(expiresAt), createdAt: serverTimestamp() });
    return { code, expiresAt };
  },

  async redeem(code: string, me: { uid: string; name: string; photo: string | null; coupleId: string | null }): Promise<string> {
    const snap = await getDoc(doc(db, 'invites', code));
    const inv = snap.exists() ? (snap.data() as InviteDoc) : null;
    const res = checkInvite(inv && { from: inv.from, expiresAt: inv.expiresAt.toMillis() }, me.uid, me.coupleId, Date.now());
    if (res !== 'ok') throw new InviteError(res);
    const coupleRef = doc(collection(db, 'couples'));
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
    b.update(doc(db, 'users', me.uid), { coupleId: coupleRef.id });
    b.delete(doc(db, 'invites', code));
    await b.commit();
    return coupleRef.id;
  },

  watchActive(uid: string, cb: (c: Couple | null) => void) {
    const q = query(collection(db, 'couples'), where('members', 'array-contains', uid), where('status', '==', 'active'));
    return onSnapshot(q, (s) => {
      const d = s.docs[0];
      cb(d ? ({ id: d.id, ...(d.data() as Omit<Couple, 'id'>) }) : null);
    });
  },

  async leave(coupleId: string, uid: string) {
    const b = writeBatch(db);
    b.update(doc(db, 'couples', coupleId), { status: 'ended', endedBy: uid, endedAt: serverTimestamp() });
    b.update(doc(db, 'users', uid), { coupleId: null });
    await b.commit();
  },

  setSince(coupleId: string, key: string | null) {
    return updateDoc(doc(db, 'couples', coupleId), { since: key });
  },

  /** Keeps my name/photo on the couple doc current. */
  updateMyCard(coupleId: string, uid: string, name: string, photo: string | null) {
    return updateDoc(doc(db, 'couples', coupleId), { [`names.${uid}`]: name, [`photos.${uid}`]: photo });
  },
};
