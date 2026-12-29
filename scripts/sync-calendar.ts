/**
 * One-way sync: WeFlow Firestore → Google Calendar.
 * Runs from GitHub Actions (.github/workflows/sync-calendar.yml).
 *
 * Syncs only calendar items for GCAL_USER_UID:
 *   - Couple appointments (couples/{cid}/appointments)
 *   - Family events (families/{fid}/fevents)
 *   - Personal busy times (people/{uid}/busy + users/{uid}/private/busyTitles)
 *
 * Never reads or writes cycle, complaints, moods, or agreements.
 */
import { applicationDefault, cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { addDaysKey, keyOf } from '../src/lib/dates';
import type { Appt } from '../src/features/appointments/status';
import type { FamilyEvent } from '../src/features/family/model';
import type { BusyItem } from '../src/features/calendar/recurrence';
import {
  diffGCalEvents,
  mapAppointment,
  mapBusyItems,
  mapFamilyEvent,
  type ExistingGCalEvent,
  type GCalEventPayload,
} from '../src/features/calendar/gcalSync';

const calendarId = process.env.GCAL_CALENDAR_ID?.trim();
const userUid = process.env.GCAL_USER_UID?.trim();
const accessToken = process.env.GCAL_ACCESS_TOKEN?.trim();
const daysBack = Number(process.env.GCAL_DAYS_BACK ?? 1);
const daysAhead = Number(process.env.GCAL_DAYS_AHEAD ?? 60);

if (!calendarId || !userUid || !accessToken) {
  console.log('GCAL_CALENDAR_ID, GCAL_USER_UID, or GCAL_ACCESS_TOKEN not configured; skipping.');
  process.exit(0);
}

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.log('No Google credentials for Firestore; skipping.');
  process.exit(0);
}

initializeApp({ credential: raw ? cert(JSON.parse(raw)) : applicationDefault(), projectId: 'my-period-d2e81' });
const db = getFirestore();

const bkkTodayKey = () => {
  const bkk = new Date(Date.now() + 7 * 3600_000);
  return keyOf(new Date(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate()));
};

async function gcalFetch(path: string, init?: RequestInit) {
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId!)}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Google Calendar API ${res.status} ${path}: ${body.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

async function listExistingEvents(fromKey: string, toKey: string): Promise<ExistingGCalEvent[]> {
  const items: ExistingGCalEvent[] = [];
  let pageToken = '';
  const timeMin = `${fromKey}T00:00:00+07:00`;
  const timeMax = `${addDaysKey(toKey, 1)}T00:00:00+07:00`;
  do {
    const params = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: 'true',
      maxResults: '250',
      ...(pageToken ? { pageToken } : {}),
    });
    const data = await gcalFetch(`/events?${params.toString()}`) as { items?: ExistingGCalEvent[]; nextPageToken?: string };
    if (data.items) items.push(...data.items);
    pageToken = data.nextPageToken ?? '';
  } while (pageToken);
  return items;
}

async function main() {
  const todayKey = bkkTodayKey();
  const fromKey = addDaysKey(todayKey, -daysBack);
  const toKey = addDaysKey(todayKey, daysAhead);

  const desired: GCalEventPayload[] = [];

  // 1) Couple appointments
  const couples = await db.collection('couples').where('members', 'array-contains', userUid).where('status', '==', 'active').get();
  for (const c of couples.docs) {
    const appts = await db.collection(`couples/${c.id}/appointments`).get();
    for (const d of appts.docs) {
      const ev = mapAppointment({ id: d.id, ...(d.data() as Omit<Appt, 'id'>) }, fromKey, toKey);
      if (ev) desired.push(ev);
    }
  }

  // 2) Family events
  const families = await db.collection('families').where('members', 'array-contains', userUid).where('status', '==', 'active').get();
  for (const f of families.docs) {
    const famName = String(f.data().name ?? 'บ้านเรา');
    const fevents = await db.collection(`families/${f.id}/fevents`).get();
    for (const d of fevents.docs) {
      const ev = mapFamilyEvent({ id: d.id, ...(d.data() as Omit<FamilyEvent, 'id'>) }, famName, fromKey, toKey);
      if (ev) desired.push(ev);
    }
  }

  // 3) Personal busy times (+ owner's private titles)
  const [busySnap, privateTitlesSnap] = await Promise.all([
    db.collection(`people/${userUid}/busy`).get(),
    db.doc(`users/${userUid}/private/busyTitles`).get(),
  ]);
  const privateTitles = (privateTitlesSnap.data() ?? {}) as Record<string, string>;
  const busyItems: BusyItem[] = busySnap.docs.map((d) => {
    const data = d.data() as Omit<BusyItem, 'id'>;
    return {
      ...data,
      id: d.id,
      title: privateTitles[d.id] ?? data.title,
    };
  });
  desired.push(...mapBusyItems(busyItems, fromKey, toKey));

  // Diff & apply
  const existing = await listExistingEvents(fromKey, toKey);
  const diff = diffGCalEvents(desired, existing);

  for (const body of diff.toCreate) {
    await gcalFetch('/events', { method: 'POST', body: JSON.stringify(body) });
  }
  for (const u of diff.toUpdate) {
    await gcalFetch(`/events/${encodeURIComponent(u.id)}`, { method: 'PATCH', body: JSON.stringify(u.body) });
  }
  for (const id of diff.toDelete) {
    await gcalFetch(`/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  console.log(`gcal sync ${fromKey}..${toKey}: desired=${desired.length} created=${diff.toCreate.length} updated=${diff.toUpdate.length} deleted=${diff.toDelete.length}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
