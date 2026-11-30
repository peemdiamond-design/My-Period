import { addDaysKey, THAI_WEEKDAYS, THAI_WEEKDAYS_SHORT, toMinutes, weekdayOf } from '../../lib/dates';

export type Repeat =
  | { freq: 'none' }
  | { freq: 'daily'; until?: string }
  | { freq: 'weekly'; days: number[]; until?: string };

export type BusyItem = {
  id: string;
  owner: string;
  title: string;
  private: boolean;
  date: string;
  allDay: boolean;
  start?: string;
  end?: string;
  repeat: Repeat;
  exceptions: string[];
  /** Set when generated from the timetable (ตารางเรียน). */
  courseId?: string;
  sessionId?: string;
  examId?: string;
  color?: string;
};

export type Occurrence = { itemId: string; owner: string; date: string; startMin: number; endMin: number; title: string; private: boolean; color?: string };

function occursOn(item: BusyItem, key: string): boolean {
  if (key < item.date || item.exceptions.includes(key)) return false;
  const r = item.repeat;
  if (r.freq === 'none') return key === item.date;
  if (r.until && key > r.until) return false;
  if (r.freq === 'daily') return true;
  return r.days.includes(weekdayOf(key));
}

export function expandBusy(items: BusyItem[], fromKey: string, toKey: string): Occurrence[] {
  const out: Occurrence[] = [];
  for (let k = fromKey; k <= toKey; k = addDaysKey(k, 1)) {
    for (const it of items) {
      if (!occursOn(it, k)) continue;
      out.push({
        itemId: it.id, owner: it.owner, date: k, title: it.title, private: it.private, ...(it.color ? { color: it.color } : {}),
        startMin: it.allDay ? 0 : toMinutes(it.start ?? '00:00'),
        endMin: it.allDay ? 1440 : toMinutes(it.end ?? '24:00'),
      });
    }
  }
  return out.sort((a, b) => (a.date === b.date ? a.startMin - b.startMin : a.date < b.date ? -1 : 1));
}

export const displayTitle = (o: Occurrence, viewer: string): string => (o.private && o.owner !== viewer ? 'ไม่ว่าง' : o.title);

export const defaultWeeklyDays = (dateKey: string): number[] => [weekdayOf(dateKey)];

export function repeatLabel(r: Repeat): string {
  if (r.freq === 'none') return 'ไม่ซ้ำ';
  if (r.freq === 'daily') return 'ทุกวัน';
  const days = [...r.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (days.length === 1) return `ทุกวัน${THAI_WEEKDAYS[days[0]]}`;
  return `ทุก ${days.map((d) => `${THAI_WEEKDAYS_SHORT[d]}.`).join(' ')}`;
}
