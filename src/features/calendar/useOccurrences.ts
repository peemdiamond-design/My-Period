import { useMemo } from 'react';
import { toMinutes } from '../../lib/dates';
import { useAppointments } from '../appointments/apptRepo';
import { useBusy } from './busyRepo';
import { expandBusy, type Occurrence } from './recurrence';

/** Busy occurrences for both partners in [fromKey, toKey], plus accepted appointments as owner '*'. */
export function useOccurrences(fromKey: string, toKey: string): Occurrence[] {
  const items = useBusy();
  const appts = useAppointments();
  return useMemo(() => {
    const accepted: Occurrence[] = appts
      .filter((a) => a.status === 'accepted' && a.date >= fromKey && a.date <= toKey)
      .map((a) => ({ itemId: `appt:${a.id}`, owner: '*', date: a.date, startMin: toMinutes(a.start), endMin: toMinutes(a.end), title: a.title, private: false }));
    return [...expandBusy(items, fromKey, toKey), ...accepted];
  }, [items, appts, fromKey, toKey]);
}
