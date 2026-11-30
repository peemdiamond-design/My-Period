import { useMemo } from 'react';
import { useBusy } from './busyRepo';
import { expandBusy, type Occurrence } from './recurrence';

/** Busy occurrences for both partners in [fromKey, toKey]. */
export function useOccurrences(fromKey: string, toKey: string): Occurrence[] {
  const items = useBusy();
  return useMemo(() => expandBusy(items, fromKey, toKey), [items, fromKey, toKey]);
}
