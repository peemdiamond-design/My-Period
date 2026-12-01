import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { bangkokDay } from './model';

const KEY = 'ff_seen';

/** Writes users/{uid}.lastSeenDay + appBuild at most once per Bangkok day per device. Feeds admin active-user counts. */
export async function pingLastSeen(uid: string, now = Date.now(), build = __APP_BUILD__): Promise<boolean> {
  const day = bangkokDay(now);
  const mark = `${uid}:${day}:${build}`;
  try { if (localStorage.getItem(KEY) === mark) return false; } catch { /* storage blocked: still ping */ }
  try {
    await updateDoc(doc(db, 'users', uid), { lastSeenDay: day, appBuild: build });
    try { localStorage.setItem(KEY, mark); } catch { /* ignore */ }
    return true;
  } catch { return false; }
}
