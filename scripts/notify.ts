/**
 * WeFlow notification sender. Runs every ~10 minutes from GitHub Actions (.github/workflows/notify.yml).
 * Spark plan has no Cloud Functions, so this polls for changes since the last run and sends FCM web pushes.
 *
 * Signs in keyless via Workload Identity Federation (see notify.yml). Never logs message text or tokens.
 */
import { applicationDefault, cert, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp, type DocumentSnapshot, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { computeModel, type Entries } from '../src/features/cycle/model';
import { addDaysKey, keyOf } from '../src/lib/dates';
import {
  agreementNote, apptNote, complaintNote, cycleNote, DEFAULT_PREFS, examNote, moodNotes, render, splitTokens, thanksNote, wants,
  type CoupleInfo, type Note, type Prefs,
} from '../src/features/notify/events';
import {
  familyExamNotes, pantryMorningNotes, choreAssignedNotes, choreMorningNotes, dateNotes, eventNotes, eventReminderNotes, familyMoodNotes, familyThanksNote,
  presenceNotes, ruleNotes, shopPingNotes, suggestionNotes, type FamInfo,
} from '../src/features/family/notes';

// Keyless by default: GitHub OIDC → Workload Identity Federation → firebase-adminsdk service account
// (google-github-actions/auth sets GOOGLE_APPLICATION_CREDENTIALS). A JSON key still works if provided.
const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw && !process.env.GOOGLE_APPLICATION_CREDENTIALS) { console.log('No Google credentials; skipping.'); process.exit(0); }
initializeApp({ credential: raw ? cert(JSON.parse(raw)) : applicationDefault(), projectId: 'my-period-d2e81' });
const db = getFirestore();
const messaging = getMessaging();

const MAX_LOOKBACK = 60 * 60_000;          // never replay more than an hour after an outage
const REMINDER_HOUR = 8;                    // Asia/Bangkok
const EVENING_HOUR = 18;                    // family events tomorrow
const ms = (v: unknown): number => (v instanceof Timestamp ? v.toMillis() : typeof v === 'number' ? v : 0);
const bangkok = (ms: number) => new Date(ms + 7 * 3600_000); // read with getUTC* only

async function main() {
  const now = Date.now();
  const stateRef = db.doc('system/notifier');
  const state = (await stateRef.get()).data() ?? {};
  const since = Math.max(Number(state.lastRun) || now - 15 * 60_000, now - MAX_LOOKBACK);
  const cycleSent: Record<string, string> = state.cycleSent ?? {};

  const couples = new Map<string, CoupleInfo | null>();
  async function coupleOf(doc: DocumentSnapshot): Promise<CoupleInfo | null> {
    const ref = doc.ref.parent.parent;
    if (!ref) return null;
    if (!couples.has(ref.id)) {
      const d = (await ref.get()).data();
      couples.set(ref.id, d ? { id: ref.id, members: d.members ?? [], names: d.names ?? {}, status: d.status } : null);
    }
    return couples.get(ref.id) ?? null;
  }

  const notes: Note[] = [];
  const add = (n: Note | null) => { if (n) notes.push(n); };

  const [appts, complaints, agreements, thanks, moodCouples] = await Promise.all([
    db.collectionGroup('appointments').where('updatedAt', '>', since).where('updatedAt', '<=', now).get(),
    db.collectionGroup('complaints').where('deliverAt', '>', Timestamp.fromMillis(since)).where('deliverAt', '<=', Timestamp.fromMillis(now)).get(),
    db.collectionGroup('agreements').where('updatedAt', '>', since).where('updatedAt', '<=', now).get(),
    db.collectionGroup('thanks').where('createdAt', '>', since).where('createdAt', '<=', now).get(),
    db.collection('couples').where('moodAt', '>', since).where('moodAt', '<=', now).get(),
  ]);
  for (const d of appts.docs) { const c = await coupleOf(d); if (c) add(apptNote({ id: d.id, ...(d.data() as Record<string, unknown>) } as never, c)); }
  for (const d of complaints.docs) { const c = await coupleOf(d); if (c) add(complaintNote(d.data() as never, c)); }
  for (const d of agreements.docs) { const c = await coupleOf(d); if (c) add(agreementNote(d.data() as never, c)); }
  for (const d of thanks.docs) { const c = await coupleOf(d); if (c) add(thanksNote(d.data() as never, c)); }
  for (const d of moodCouples.docs) {
    const x = d.data();
    for (const n of moodNotes({ id: d.id, members: x.members ?? [], names: x.names ?? {}, status: x.status, moods: x.moods }, since, now)) add(n);
  }

  // Daily cycle reminder, once per user per Bangkok day, after REMINDER_HOUR.
  const bkk = bangkok(now);
  const bkkDay = `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, '0')}-${String(bkk.getUTCDate()).padStart(2, '0')}`;
  if (bkk.getUTCHours() >= REMINDER_HOUR) {
    const users = await db.collection('users').where('cycleEnabled', '==', true).where('notify.cycle', '==', true).get();
    for (const u of users.docs) {
      if (cycleSent[u.id] === bkkDay) continue;
      const cyc = (await db.doc(`users/${u.id}/private/cycle`).get()).data();
      if (!cyc) continue;
      const entries = (cyc.entries ?? {}) as Entries;
      const today = new Date(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate());
      const model = computeModel(entries, today, { cycleLength: cyc.settings?.cycleLength ?? 28, periodLength: cyc.settings?.periodLength ?? 5 });
      const n = cycleNote(u.id, model, !!entries[keyOf(today)]?.isPeriod);
      cycleSent[u.id] = bkkDay; // checked today, whether or not a reminder was due
      add(n);
    }
  }

  // Exam reminders (timetable), once per Bangkok day after REMINDER_HOUR, for exams tomorrow.
  let examDay: string | undefined = state.examDay;
  if (bkk.getUTCHours() >= REMINDER_HOUR && examDay !== bkkDay) {
    const tomorrow = addDaysKey(bkkDay, 1);
    const exams = await db.collectionGroup('busy').where('date', '==', tomorrow).get();
    const famsOf = new Map<string, QueryDocumentSnapshot[]>();
    for (const d of exams.docs) {
      const item = d.data() as { owner: string; title: string; private: boolean; examId?: string; date: string };
      add(examNote(item as never, tomorrow));
      // Families the student shares exams with: their admins get a heads-up.
      if (!item.examId) continue;
      if (!famsOf.has(item.owner)) famsOf.set(item.owner, (await db.collection('families').where('members', 'array-contains', item.owner).where('status', '==', 'active').get()).docs);
      for (const fd of famsOf.get(item.owner)!) {
        const x = fd.data();
        for (const n of familyExamNotes(item, { id: fd.id, name: x.name ?? '', members: x.members ?? [], names: x.names ?? {}, status: x.status, roles: x.roles, examShare: x.examShare }, tomorrow)) add(n);
      }
    }
    examDay = bkkDay;
  }

  // ---- Family mode (families/{fid}/f*) ----
  const fams = new Map<string, (FamInfo & Record<string, unknown>) | null>();
  async function famById(fid: string) {
    if (!fams.has(fid)) {
      const d = (await db.doc(`families/${fid}`).get()).data();
      fams.set(fid, d ? { id: fid, name: d.name ?? '', members: d.members ?? [], names: d.names ?? {}, status: d.status, ...d } : null);
    }
    return fams.get(fid) ?? null;
  }
  const famOf = (doc: DocumentSnapshot) => { const p = doc.ref.parent.parent; return p ? famById(p.id) : Promise.resolve(null); };
  const ts = (x: number) => Timestamp.fromMillis(x);
  const [fNew, fRsvp, fChores, fPings, fRules, fSugs, fThanks, fFamPresence, fFamMood] = await Promise.all([
    db.collectionGroup('fevents').where('createdAt', '>', ts(since)).where('createdAt', '<=', ts(now)).get(),
    db.collectionGroup('fevents').where('rsvpAt', '>', ts(since)).where('rsvpAt', '<=', ts(now)).get(),
    db.collectionGroup('fchores').where('updatedAt', '>', ts(since)).where('updatedAt', '<=', ts(now)).get(),
    db.collectionGroup('fpings').where('createdAt', '>', ts(since)).where('createdAt', '<=', ts(now)).get(),
    db.collectionGroup('frules').where('updatedAt', '>', ts(since)).where('updatedAt', '<=', ts(now)).get(),
    db.collectionGroup('fsuggestions').where('deliverAt', '>', ts(since)).where('deliverAt', '<=', ts(now)).get(),
    db.collectionGroup('fthanks').where('createdAt', '>', ts(since)).where('createdAt', '<=', ts(now)).get(),
    db.collection('families').where('presenceAt', '>', since).where('presenceAt', '<=', now).get(),
    db.collection('families').where('moodAt', '>', since).where('moodAt', '<=', now).get(),
  ]);
  const evOf = (d: DocumentSnapshot) => { const x = d.data() ?? {}; return { id: d.id, title: x.title, date: x.date, start: x.start, by: x.by, rsvp: x.rsvp ?? {}, createdAt: ms(x.createdAt), rsvpAt: ms(x.rsvpAt) }; };
  const seenEv = new Set<string>();
  for (const d of [...fNew.docs, ...fRsvp.docs]) {
    if (seenEv.has(d.ref.path)) continue; seenEv.add(d.ref.path);
    const f = await famOf(d); if (f) for (const n of eventNotes(evOf(d), f, since, now)) add(n);
  }
  for (const d of fChores.docs) {
    const f = await famOf(d); const x = d.data();
    if (f) for (const n of choreAssignedNotes({ id: d.id, title: x.title, assignees: x.assignees ?? [], rotate: x.rotate ?? 'none', startKey: x.startKey, doneLog: x.doneLog ?? {}, by: x.by, updatedAt: ms(x.updatedAt) }, f, since, now, bkkDay)) add(n);
  }
  for (const d of fPings.docs) {
    const f = await famOf(d); if (!f) continue;
    const open = await db.collection(`families/${f.id}/fshopping`).where('done', '==', false).count().get();
    for (const n of shopPingNotes(d.data() as never, f, open.data().count)) add(n);
  }
  for (const d of fRules.docs) { const f = await famOf(d); const x = d.data(); if (f) for (const n of ruleNotes({ id: d.id, text: x.text, by: x.by, votes: x.votes ?? [], status: x.status, updatedAt: ms(x.updatedAt) }, f, since, now)) add(n); }
  for (const d of fSugs.docs) { const f = await famOf(d); if (f) for (const n of suggestionNotes(d.data() as never, f)) add(n); }
  for (const d of fThanks.docs) { const f = await famOf(d); if (f) add(familyThanksNote(d.data() as never, f)); }
  for (const d of fFamPresence.docs) { const f = await famById(d.id); if (f) for (const n of presenceNotes(f as never, since, now)) add(n); }
  for (const d of fFamMood.docs) { const f = await famById(d.id); if (f) for (const n of familyMoodNotes(f as never, since, now)) add(n); }

  // Family morning: today's chores per person and important dates (3 days before / on the day).
  let famMorning: string | undefined = state.famMorning;
  if (bkk.getUTCHours() >= REMINDER_HOUR && famMorning !== bkkDay) {
    const [chores, dates, pantry] = await Promise.all([db.collectionGroup('fchores').get(), db.collectionGroup('fdates').get(), db.collectionGroup('fpantry').get()]);
    const byFam = new Map<string, never[]>();
    for (const d of chores.docs) { const fid = d.ref.parent.parent?.id; if (fid) byFam.set(fid, [...(byFam.get(fid) ?? []), { id: d.id, ...d.data() } as never]); }
    for (const [fid, list] of byFam) { const f = await famById(fid); if (f) for (const n of choreMorningNotes(list, f, bkkDay)) add(n); }
    for (const d of dates.docs) { const f = await famOf(d); if (f) for (const n of dateNotes({ id: d.id, ...d.data() } as never, f, bkkDay)) add(n); }
    // Pantry: things expiring today/tomorrow, one note per family for its adults.
    const pantryBy = new Map<string, never[]>();
    for (const d of pantry.docs) { const fid = d.ref.parent.parent?.id; if (fid) pantryBy.set(fid, [...(pantryBy.get(fid) ?? []), d.data() as never]); }
    for (const [fid, list] of pantryBy) { const f = await famById(fid); if (f) for (const n of pantryMorningNotes(list, f as never, bkkDay)) add(n); }
    famMorning = bkkDay;
  }
  // Family evening: events tomorrow.
  let famEvening: string | undefined = state.famEvening;
  if (bkk.getUTCHours() >= EVENING_HOUR && famEvening !== bkkDay) {
    const tomorrow = addDaysKey(bkkDay, 1);
    const evs = await db.collectionGroup('fevents').where('date', '==', tomorrow).get();
    for (const d of evs.docs) { const f = await famOf(d); if (f) for (const n of eventReminderNotes(evOf(d), f, tomorrow)) add(n); }
    famEvening = bkkDay;
  }

  let sent = 0, dropped = 0;
  const prefsCache = new Map<string, { prefs: Prefs; tokens: string[] }>();
  for (const n of notes) {
    if (!prefsCache.has(n.to)) {
      const [u, p] = await Promise.all([db.doc(`users/${n.to}`).get(), db.doc(`users/${n.to}/private/push`).get()]);
      const { live, stale } = splitTokens(p.data()?.tokens ?? {}, now);
      if (stale.length) {
        dropped += stale.length;
        await db.doc(`users/${n.to}/private/push`).set({ tokens: Object.fromEntries(stale.map((t: string) => [t, FieldValue.delete()])) }, { merge: true });
      }
      prefsCache.set(n.to, { prefs: { ...DEFAULT_PREFS, ...(u.data()?.notify ?? {}) }, tokens: live });
    }
    const { prefs, tokens } = prefsCache.get(n.to)!;
    if (!tokens.length || !wants(n, prefs)) continue;
    const { title, body } = render(n, prefs);
    const res = await messaging.sendEachForMulticast({
      tokens,
      data: { title, body, url: n.url, tag: n.tag },
      webpush: { headers: { Urgency: 'high', TTL: '86400' } },
    });
    sent += res.successCount;
    const dead = res.responses.flatMap((r, i) => (!r.success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test(r.error?.code ?? '') ? [tokens[i]] : []));
    if (dead.length) {
      dropped += dead.length;
      await db.doc(`users/${n.to}/private/push`).set({ tokens: Object.fromEntries(dead.map((t) => [t, FieldValue.delete()])) }, { merge: true });
      prefsCache.set(n.to, { prefs, tokens: tokens.filter((t) => !dead.includes(t)) });
    }
  }

  await stateRef.set({ lastRun: now, cycleSent, ...(examDay ? { examDay } : {}), ...(famMorning ? { famMorning } : {}), ...(famEvening ? { famEvening } : {}) }, { merge: false });
  console.log(`notes=${notes.length} sent=${sent} droppedTokens=${dropped}`);
}

main().catch((e) => { console.error('notifier failed:', e?.code ?? e?.message ?? e); process.exit(1); });
