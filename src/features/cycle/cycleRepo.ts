import { deleteField, doc, getDocFromServer, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { addDays, keyOf, parseKey } from '../../lib/dates';
import { planMigration } from './migrate';
import { dayWrite } from './cycleWrites';
import type { DayEntry, Entries } from './model';

/** calendar = phase + fertile + the logged period days (never notes, moods, symptoms or intimacy). */
export type ShareLevel = 'none' | 'phase' | 'phase_fertile' | 'calendar';
export type CycleSettings = { cycleLength: number; periodLength: number; shareLevel: ShareLevel };
export const DEFAULT_CYCLE_SETTINGS: CycleSettings = { cycleLength: 28, periodLength: 5, shareLevel: 'none' };
export type CycleDoc = { entries: Entries; settings: CycleSettings };

const rootRef = (uid: string) => doc(db, 'users', uid);
const cycleRef = (uid: string) => doc(db, 'users', uid, 'private', 'cycle');

export const cycleRepo = {
  watch(uid: string, cb: (c: CycleDoc) => void) {
    return onSnapshot(cycleRef(uid), (s) => {
      const d = (s.data() ?? {}) as Partial<CycleDoc>;
      cb({ entries: d.entries ?? {}, settings: { ...DEFAULT_CYCLE_SETTINGS, ...(d.settings ?? {}) } });
    });
  },

  async setDay(uid: string, key: string, entry: DayEntry | null) {
    if (entry) { const w = dayWrite(key, entry); return setDoc(cycleRef(uid), w.data, w.options); }
    return updateDoc(cycleRef(uid), { [`entries.${key}`]: deleteField() });
  },

  /** Marks every day in [fromKey, toKey] as a period day, keeping other fields. */
  async setRange(uid: string, fromKey: string, toKey: string, current: Entries) {
    let s = parseKey(fromKey), e = parseKey(toKey);
    if (s > e) [s, e] = [e, s];
    const patch: Entries = {};
    for (let d = s; d <= e; d = addDays(d, 1)) {
      const k = keyOf(d);
      const cur = current[k] ?? { isPeriod: false, isSex: false, note: '' };
      patch[k] = { ...cur, isPeriod: true, flow: cur.flow ?? 'Medium' };
    }
    await setDoc(cycleRef(uid), { entries: patch }, { merge: true });
    return Object.keys(patch).length;
  },

  /** Replaces all entries (used by undo of a range and by import). */
  replaceEntries(uid: string, entries: Entries) {
    return updateDoc(cycleRef(uid), { entries });
  },

  updateSettings(uid: string, patch: Partial<CycleSettings>) {
    return setDoc(cycleRef(uid), { settings: patch }, { merge: true });
  },

  /**
   * Copies legacy root-level day entries into private/cycle, then removes them from the root.
   * Reads from the server (never a stale cache), merges in every legacy key that private/cycle lacks,
   * and deletes legacy keys only after that write succeeded. Throws when offline so the UI can wait.
   */
  async migrateIfNeeded(uid: string): Promise<number> {
    const [root, cyc] = await Promise.all([getDocFromServer(rootRef(uid)), getDocFromServer(cycleRef(uid))]);
    const rootData = (root.data() ?? {}) as Record<string, unknown>;
    const existing = cyc.exists() ? ((cyc.data().entries ?? {}) as Entries) : null;
    const plan = planMigration(rootData, existing);
    if (!plan) return 0;
    const copied = Object.keys(plan.toCopy).length;
    if (copied || !cyc.exists()) {
      await setDoc(cycleRef(uid), { entries: plan.toCopy, ...(cyc.exists() ? {} : { settings: DEFAULT_CYCLE_SETTINGS }) }, { merge: true });
    }
    await updateDoc(rootRef(uid), Object.fromEntries(plan.legacyKeys.map((k) => [k, deleteField()])));
    return copied;
  },
};
