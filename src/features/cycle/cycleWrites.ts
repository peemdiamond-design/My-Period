import { FieldPath } from 'firebase/firestore';
import type { DayEntry } from './model';

/** setDoc arguments that replace entries[key] wholesale (merge:true would deep-merge and keep cleared fields). */
export function dayWrite(key: string, entry: DayEntry) {
  return { data: { entries: { [key]: entry } }, options: { mergeFields: [new FieldPath('entries', key)] } };
}
