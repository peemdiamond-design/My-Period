import { deleteField, doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { addDays, keyOf, parseKey } from '../../lib/dates';
import { legacyKeysOf, planMigration } from './migrate';
import type { DayEntry, Entries } from './model';

export type ShareLevel = 'none' | 'phase' | 'phase_fertile';
export type CycleSettings = { cycleLength: number; periodLength: number; shareLevel: ShareLevel };
export const DEFAULT_CYCLE_SETTINGS: CycleSettings = { cycleLength: 28, periodLength: 5, shareLevel: 'phase' };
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
    if (entry) return setDoc(cycleRef(uid), { entries: { [key]: entry } }, { merge: true });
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
   * Write first, delete second: a crash in between re-runs as cleanup only.
   */
  async migrateIfNeeded(uid: string): Promise<number> {
    const [root, cyc] = await Promise.all([getDoc(rootRef(uid)), getDoc(cycleRef(uid))]);
    const rootData = (root.data() ?? {}) as Record<string, unknown>;
    const plan = planMigration(rootData, cyc.exists());
    if (plan) await setDoc(cycleRef(uid), { entries: plan.entries, settings: DEFAULT_CYCLE_SETTINGS });
    const leftover = legacyKeysOf(rootData);
    if (leftover.length) await updateDoc(rootRef(uid), Object.fromEntries(leftover.map((k) => [k, deleteField()])));
    return plan ? plan.legacyKeys.length : 0;
  },
};
