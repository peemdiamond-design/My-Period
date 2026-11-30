import { isDateKey } from '../../lib/dates';
import type { DayEntry, Entries } from './model';

export type MigrationPlan = { toCopy: Entries; legacyKeys: string[] };

/**
 * Legacy Dart's Period stored day entries as date keys on the root of users/{uid}.
 * `existing` is private/cycle.entries (null if that doc does not exist yet).
 * Every legacy key missing from `existing` is copied; entries already there win.
 * All legacy keys may be deleted from the root only after `toCopy` has been written.
 */
export function planMigration(rootDoc: Record<string, unknown>, existing: Entries | null): MigrationPlan | null {
  const legacyKeys = Object.keys(rootDoc).filter(isDateKey);
  if (!legacyKeys.length) return null;
  const toCopy: Entries = {};
  for (const k of legacyKeys) if (!existing || !(k in existing)) toCopy[k] = rootDoc[k] as DayEntry;
  return { toCopy, legacyKeys };
}
