import { collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { deleteUser, GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth';
import { auth, db } from '../../lib/firebase';

/** Removes my data, ends the couple, then deletes the auth user (re-authenticating if the session is old). */
export async function deleteAccount(uid: string, coupleId: string | null): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw new Error('not_signed_in');
  if (coupleId) {
    const mine = await getDocs(query(collection(db, 'couples', coupleId, 'busy'), where('owner', '==', uid)));
    const b = writeBatch(db);
    mine.docs.forEach((d) => b.delete(d.ref));
    b.delete(doc(db, 'couples', coupleId, 'cycleShare', uid));
    await b.commit();
    await updateDoc(doc(db, 'couples', coupleId), { status: 'ended', endedBy: uid, endedAt: serverTimestamp() }).catch(() => {});
  }
  await deleteDoc(doc(db, 'users', uid, 'private', 'cycle'));
  await deleteDoc(doc(db, 'users', uid));
  try {
    await deleteUser(user);
  } catch (e) {
    if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e;
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
    await deleteUser(user);
  }
}
