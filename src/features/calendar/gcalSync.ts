/**
 * Pure mapping & diff logic for one-way sync: WeFlow → Google Calendar.
 * Strictly calendar items only (appointments, family events, busy times).
 * Never touches cycle, complaints, moods, or agreements.
 */
import { addDaysKey, fromMinutes } from '../../lib/dates';
import type { Appt } from '../appointments/status';
import type { FamilyEvent } from '../family/model';
import { expandBusy, type BusyItem } from './recurrence';

export const WEFLOW_SOURCE = 'weflow';
export const TIMEZONE = 'Asia/Bangkok';

export type GCalDateTime =
  | { dateTime: string; timeZone: string }
  | { date: string };

export type GCalEventPayload = {
  summary: string;
  description?: string;
  location?: string;
  start: GCalDateTime;
  end: GCalDateTime;
  extendedProperties: {
    private: {
      weflowSource: typeof WEFLOW_SOURCE;
      weflowKey: string;
      weflowHash: string;
    };
  };
};

export type ExistingGCalEvent = {
  id: string;
  summary?: string;
  extendedProperties?: {
    private?: Record<string, string>;
  };
};

export type SyncDiff = {
  toCreate: GCalEventPayload[];
  toUpdate: Array<{ id: string; body: GCalEventPayload }>;
  toDelete: string[];
};

const pad2 = (n: number) => String(n).padStart(2, '0');
const normTime = (hhmm: string) => {
  const [h = '0', m = '0'] = hhmm.split(':');
  return `${pad2(Number(h))}:${pad2(Number(m))}`;
};
const toDateTime = (date: string, hhmm: string): GCalDateTime => ({
  dateTime: `${date}T${normTime(hhmm)}:00+07:00`,
  timeZone: TIMEZONE,
});

function simpleHash(input: string): string {
  // Deterministic 32-bit FNV-1a hex hash (no node:crypto needed in pure module).
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function makeEvent(
  weflowKey: string,
  summary: string,
  start: GCalDateTime,
  end: GCalDateTime,
  extra?: { location?: string; description?: string },
): GCalEventPayload {
  const body = {
    summary,
    ...(extra?.location ? { location: extra.location } : {}),
    ...(extra?.description ? { description: extra.description } : {}),
    start,
    end,
  };
  const weflowHash = simpleHash(JSON.stringify(body));
  return {
    ...body,
    extendedProperties: {
      private: {
        weflowSource: WEFLOW_SOURCE,
        weflowKey,
        weflowHash,
      },
    },
  };
}

export function mapAppointment(a: Appt, fromKey: string, toKey: string): GCalEventPayload | null {
  if (a.status === 'cancelled' || a.status === 'declined') return null;
  if (a.date < fromKey || a.date > toKey) return null;
  const tag = a.status === 'accepted' ? '' : a.status === 'countered' ? ' [เสนอเวลาใหม่]' : ' [รอตอบ]';
  const descParts = [
    a.note?.trim() || '',
    a.mapsUrl ? `แผนที่: ${a.mapsUrl}` : '',
    'ซิงก์จาก WeFlow (นัดคู่รัก)',
  ].filter(Boolean);
  return makeEvent(
    `appt:${a.id}`,
    `${a.title}${tag}`,
    toDateTime(a.date, a.start),
    toDateTime(a.date, a.end),
    { location: a.place, description: descParts.join('\n') },
  );
}

export function mapFamilyEvent(e: FamilyEvent, familyName: string, fromKey: string, toKey: string): GCalEventPayload | null {
  if (e.date < fromKey || e.date > toKey) return null;
  return makeEvent(
    `fev:${e.id}`,
    `${e.title} (${familyName})`,
    toDateTime(e.date, e.start),
    toDateTime(e.date, e.end),
    { location: e.place, description: `ซิงก์จาก WeFlow (นัดครอบครัว: ${familyName})` },
  );
}

export function mapBusyItems(items: BusyItem[], fromKey: string, toKey: string): GCalEventPayload[] {
  const occs = expandBusy(items, fromKey, toKey);
  return occs.map((o) => {
    const title = o.title?.trim() || 'ไม่ว่าง';
    const isAllDay = o.startMin === 0 && o.endMin >= 1440;
    const start: GCalDateTime = isAllDay
      ? { date: o.date }
      : toDateTime(o.date, fromMinutes(o.startMin));
    const end: GCalDateTime = isAllDay
      ? { date: addDaysKey(o.date, 1) }
      : o.endMin >= 1440
        ? toDateTime(addDaysKey(o.date, 1), '00:00')
        : toDateTime(o.date, fromMinutes(o.endMin));
    return makeEvent(
      `busy:${o.itemId}:${o.date}`,
      title,
      start,
      end,
      { description: 'ซิงก์จาก WeFlow (ตารางของฉัน)' },
    );
  });
}

/**
 * Diffs desired WeFlow events against existing Google Calendar events.
 * Only events carrying extendedProperties.private.weflowSource === 'weflow' are ever updated or deleted;
 * user's own Google Calendar events are strictly untouched.
 */
export function diffGCalEvents(desired: GCalEventPayload[], existing: ExistingGCalEvent[]): SyncDiff {
  const existingByKey = new Map<string, ExistingGCalEvent>();
  const toDelete: string[] = [];

  for (const ev of existing) {
    const priv = ev.extendedProperties?.private;
    if (priv?.weflowSource !== WEFLOW_SOURCE || !priv.weflowKey) continue;
    if (existingByKey.has(priv.weflowKey)) {
      // Remove duplicate synced entries if any were ever created.
      toDelete.push(ev.id);
    } else {
      existingByKey.set(priv.weflowKey, ev);
    }
  }

  const toCreate: GCalEventPayload[] = [];
  const toUpdate: Array<{ id: string; body: GCalEventPayload }> = [];
  const seenKeys = new Set<string>();

  for (const d of desired) {
    const key = d.extendedProperties.private.weflowKey;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const match = existingByKey.get(key);
    if (!match) {
      toCreate.push(d);
    } else if (match.extendedProperties?.private?.weflowHash !== d.extendedProperties.private.weflowHash) {
      toUpdate.push({ id: match.id, body: d });
    }
  }

  for (const [key, ev] of existingByKey) {
    if (!seenKeys.has(key)) toDelete.push(ev.id);
  }

  return { toCreate, toUpdate, toDelete };
}
