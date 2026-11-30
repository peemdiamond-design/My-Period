import { isDateKey } from '../../lib/dates';
import type { DayEntry, Entries } from './model';

export type MigrationPlan = { entries: Entries; legacyKeys: string[] };

/**
 * Legacy Dart's Period stored day entries as date keys on the root of users/{uid}.
 * Returns what to copy into users/{uid}/private/cycle, or null when there is nothing to do.
 */
export function planMigration(rootDoc: Record<string, unknown>, hasCycleDoc: boolean): MigrationPlan | null {
  if (hasCycleDoc) return null;
  const legacyKeys = Object.keys(rootDoc).filter(isDateKey);
  if (!legacyKeys.length) return null;
  const entries: Entries = {};
  for (const k of legacyKeys) entries[k] = rootDoc[k] as DayEntry;
  return { entries, legacyKeys };
}

export const legacyKeysOf = (rootDoc: Record<string, unknown>): string[] => Object.keys(rootDoc).filter(isDateKey);
