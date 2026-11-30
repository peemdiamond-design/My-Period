import type { Appt } from './status';
import { safeHttpsUrl } from './safeUrl';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\r?\n/g, '\\n');
const stamp = (date: string, hhmm: string) => `${date.replace(/-/g, '')}T${hhmm.replace(':', '')}00`;

/** Floating local time (no TZ) so the phone puts it at the same wall-clock time. */
export function toIcs(a: Appt): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FanFlow//TH',
    'BEGIN:VEVENT',
    `UID:${a.id}@fanflow.peemcn25.dev`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${stamp(a.date, a.start)}`,
    `DTEND:${stamp(a.date, a.end)}`,
    `SUMMARY:${esc(a.title)}`,
    ...(a.place ? [`LOCATION:${esc(a.place)}`] : []),
    ...(a.note ? [`DESCRIPTION:${esc(a.note)}`] : []),
    ...(safeHttpsUrl(a.mapsUrl) ? [`URL:${safeHttpsUrl(a.mapsUrl)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
}

export function downloadIcs(a: Appt) {
  const blob = new Blob([toIcs(a)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fanflow-${a.date}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
