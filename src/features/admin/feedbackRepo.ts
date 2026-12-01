import { addDoc, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';

export const FEEDBACK_MAX = 1000;

/** Users can only send; reading is admin-only (see firestore.rules). */
export function sendFeedback(uid: string, kind: 'bug' | 'idea', text: string) {
  const t = text.trim();
  if (!t || t.length > FEEDBACK_MAX) throw new Error('invalid');
  return addDoc(collection(db, 'feedback'), { uid, kind, text: t, status: 'new', appBuild: __APP_BUILD__, createdAt: Date.now() });
}
