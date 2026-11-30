import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { deleteUser, GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth';
import { auth, db } from '../../lib/firebase';
import { deletionTargets } from './deletionTargets';

/**
 * Re-authenticates first (so a cancelled popup leaves everything intact), then removes my data from
 * every couple I was ever in, ends the active couple, deletes my private docs and finally the auth user.
 */
export async function deleteAccount(uid: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw new Error('not_signed_in');
  await reauthenticateWithPopup(user, new GoogleAuthProvider());

  const couples = await getDocs(query(collection(db, 'couples'), where('members', 'array-contains', uid)));
  const withBusy = await Promise.all(couples.docs.map(async (c) => ({
    id: c.id,
    active: c.data().status === 'active',
    myBusyIds: (await getDocs(query(collection(db, 'couples', c.id, 'busy'), where('owner', '==', uid)))).docs.map((d) => d.id),
  })));

  const pending = (await getDoc(doc(db, 'users', uid))).data()?.pendingInvite as string | null | undefined;
  const paths = deletionTargets(uid, withBusy, pending);
  for (let i = 0; i < paths.length; i += 400) {
    const b = writeBatch(db);
    paths.slice(i, i + 400).forEach((p) => b.delete(doc(db, p)));
    await b.commit();
  }
  await Promise.all(withBusy.filter((c) => c.active).map((c) =>
    updateDoc(doc(db, 'couples', c.id), { status: 'ended', endedBy: uid, endedAt: serverTimestamp() }).catch(() => {})));
  await deleteUser(user);
}
