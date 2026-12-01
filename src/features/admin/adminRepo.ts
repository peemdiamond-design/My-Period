import { addDoc, collection, doc, getDocs, limit, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { AdminAction, AdminRequest, DayStat, Feedback, Health, Stats } from './model';

type Unsub = () => void;
const listen = <T,>(q: ReturnType<typeof query>, cb: (rows: T[]) => void): Unsub =>
  onSnapshot(q, (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T)), () => cb([]));

export const adminRepo = {
  watchStats: (cb: (s: Stats | null) => void): Unsub => onSnapshot(doc(db, 'admin', 'stats'), (s) => cb((s.data() as Stats) ?? null), () => cb(null)),
  watchHealth: (cb: (h: Health | null) => void): Unsub => onSnapshot(doc(db, 'admin', 'health'), (s) => cb((s.data() as Health) ?? null), () => cb(null)),
  async days(n = 30): Promise<DayStat[]> {
    const s = await getDocs(query(collection(db, 'admin', 'stats', 'days'), orderBy('day', 'desc'), limit(n)));
    return s.docs.map((d) => d.data() as DayStat).reverse();
  },
  watchFeedback: (cb: (rows: Feedback[]) => void): Unsub => listen(query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(50)), cb),
  markFeedback: (id: string, status: 'new' | 'done') => updateDoc(doc(db, 'feedback', id), { status }),
  watchRequests: (cb: (rows: (AdminRequest & { id: string })[]) => void): Unsub => listen(query(collection(db, 'adminRequests'), orderBy('createdAt', 'desc'), limit(30)), cb),
  queue(by: string, action: AdminAction, target: string, confirm?: string) {
    return addDoc(collection(db, 'adminRequests'), { action, target: target.trim(), ...(confirm ? { confirm: confirm.trim() } : {}), by, status: 'queued', createdAt: Date.now() });
  },
  watchLog: (cb: (rows: { id: string; by: string; action: string; at: number; via?: string; detail?: Record<string, unknown> }[]) => void): Unsub =>
    listen(query(collection(db, 'adminLog'), orderBy('at', 'desc'), limit(30)), cb),
};

export const SUPPORT_WORKFLOW_URL = 'https://github.com/peemdiamond-design/My-Period/actions/workflows/admin-support.yml';
export const STATS_WORKFLOW_URL = 'https://github.com/peemdiamond-design/My-Period/actions/workflows/admin-stats.yml';
