import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, Timestamp, updateDoc, where, writeBatch, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, test } from 'vitest';

let env: RulesTestEnvironment;
const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore;
const HOUR = 3600_000;

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-fanflow', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'users/A'), { nickname: 'A', coupleId: 'c1' });
    await setDoc(doc(db, 'users/A/private/cycle'), { entries: {} });
    await setDoc(doc(db, 'couples/c1'), { members: ['A', 'B'], status: 'active', names: { A: 'A', B: 'B' }, photos: {}, since: null });
    await setDoc(doc(db, 'couples/ended'), { members: ['A', 'B'], status: 'ended', names: {}, photos: {}, since: null });
    await setDoc(doc(db, 'couples/c1/busy/e1'), { owner: 'A', title: 'เรียน', private: false });
    await setDoc(doc(db, 'couples/ended/busy/e1'), { owner: 'A', title: 'เรียน', private: false });
    await setDoc(doc(db, 'couples/c1/complaints/past'), { author: 'A', text: 'x', deliverAt: Timestamp.fromMillis(Date.now() - HOUR), resolvedBy: [] });
    await setDoc(doc(db, 'couples/c1/complaints/future'), { author: 'A', text: 'y', deliverAt: Timestamp.fromMillis(Date.now() + HOUR), resolvedBy: [] });
    await setDoc(doc(db, 'couples/c1/agreements/g1'), { text: 'ห้ามข้ามคืน', proposedBy: 'A', acceptedBy: ['A'], version: 1, status: 'proposed' });
    await setDoc(doc(db, 'invites/GOOD22'), { from: 'Z', name: 'Z', photo: null, expiresAt: Timestamp.fromMillis(Date.now() + HOUR) });
    await setDoc(doc(db, 'invites/OLD222'), { from: 'Z', name: 'Z', photo: null, expiresAt: Timestamp.fromMillis(Date.now() - HOUR) });
  });
});

const coupleOf = (a: string, b: string, inviteCode: string) => ({ members: [a, b], inviteCode, status: 'active', names: { [a]: a, [b]: b }, photos: {}, since: null });

test('private cycle is owner-only', async () => {
  await assertSucceeds(getDoc(doc(as('A'), 'users/A/private/cycle')));
  await assertFails(getDoc(doc(as('B'), 'users/A/private/cycle')));
  await assertFails(getDoc(doc(anon(), 'users/A')));
});

test('outsider cannot read couple data', async () => {
  await assertFails(getDoc(doc(as('C'), 'couples/c1')));
  await assertFails(getDoc(doc(as('C'), 'couples/c1/busy/e1')));
  await assertSucceeds(getDoc(doc(as('B'), 'couples/c1/busy/e1')));
});

test('redeem: creating a couple needs a valid invite from the other member', async () => {
  await assertFails(setDoc(doc(as('Z'), 'couples/GOOD22'), coupleOf('Z', 'Z', 'GOOD22')));   // self
  await assertFails(setDoc(doc(as('C'), 'couples/GOOD22'), coupleOf('Y', 'C', 'GOOD22')));   // invite is from Z, not Y
  await assertFails(setDoc(doc(as('C'), 'couples/OLD222'), coupleOf('Z', 'C', 'OLD222')));   // expired
  await assertFails(setDoc(doc(as('C'), 'couples/GOOD22'), coupleOf('Z', 'D', 'GOOD22')));   // writing someone else in
  await assertFails(setDoc(doc(as('C'), 'couples/other'), coupleOf('Z', 'C', 'GOOD22')));   // id must be the code
  await assertSucceeds(setDoc(doc(as('C'), 'couples/GOOD22'), coupleOf('Z', 'C', 'GOOD22')));
});

test('invites: only create your own, nobody lists them', async () => {
  await assertSucceeds(setDoc(doc(as('A'), 'invites/NEW222'), { from: 'A', name: 'A', photo: null, expiresAt: Timestamp.fromMillis(Date.now() + 23 * HOUR) }));
  await assertFails(setDoc(doc(as('A'), 'invites/BAD222'), { from: 'B', name: 'B', photo: null, expiresAt: Timestamp.fromMillis(Date.now() + HOUR) }));
  await assertFails(getDocs(collection(as('A'), 'invites')));
});

test('delayed complaint is hidden from the partner until deliverAt', async () => {
  await assertFails(getDoc(doc(as('B'), 'couples/c1/complaints/future')));
  await assertSucceeds(getDoc(doc(as('B'), 'couples/c1/complaints/past')));
  await assertSucceeds(getDocs(query(collection(as('B'), 'couples/c1/complaints'), where('deliverAt', '<=', Timestamp.fromMillis(Date.now() - 5000)))));
  await assertFails(getDocs(collection(as('B'), 'couples/c1/complaints')));
  // Cheap delivery check: only complaints delivered since the listener's bound.
  await assertSucceeds(getDocs(query(collection(as('B'), 'couples/c1/complaints'), where('deliverAt', '>', Timestamp.fromMillis(Date.now() - 2 * HOUR)), where('deliverAt', '<=', Timestamp.fromMillis(Date.now() - 5000)), limit(1))));
  await assertFails(getDocs(query(collection(as('B'), 'couples/c1/complaints'), where('deliverAt', '>', Timestamp.fromMillis(Date.now() - 2 * HOUR)), limit(1))));
  await assertSucceeds(getDoc(doc(as('A'), 'couples/c1/complaints/future')));
  await assertSucceeds(getDocs(query(collection(as('A'), 'couples/c1/complaints'), where('author', '==', 'A'))));
});

test('partner may ack and resolve but not rewrite a complaint', async () => {
  await assertSucceeds(updateDoc(doc(as('B'), 'couples/c1/complaints/past'), { ackAt: Timestamp.now(), resolvedBy: ['B'] }));
  await assertFails(updateDoc(doc(as('B'), 'couples/c1/complaints/past'), { text: 'แก้แล้ว' }));
  await assertFails(deleteDoc(doc(as('A'), 'couples/c1/complaints/past')));   // already delivered
  await assertSucceeds(deleteDoc(doc(as('A'), 'couples/c1/complaints/future'))); // still scheduled
});

test('busy items: partner reads, only owner writes', async () => {
  await assertFails(updateDoc(doc(as('B'), 'couples/c1/busy/e1'), { title: 'แก้' }));
  await assertSucceeds(updateDoc(doc(as('A'), 'couples/c1/busy/e1'), { title: 'แก้' }));
  await assertFails(setDoc(doc(as('B'), 'couples/c1/busy/e2'), { owner: 'A', title: 'ปลอม', private: false }));
  await assertSucceeds(setDoc(doc(as('B'), 'couples/c1/busy/e3'), { owner: 'B', title: 'ทำงาน', private: false }));
});

test('ended couple is read-only', async () => {
  await assertSucceeds(getDoc(doc(as('A'), 'couples/ended/busy/e1')));
  await assertFails(updateDoc(doc(as('A'), 'couples/ended/busy/e1'), { title: 'x' }));
  await assertFails(updateDoc(doc(as('A'), 'couples/ended'), { status: 'active' }));
});

test('agreement: partner may only add themself to acceptedBy', async () => {
  await assertFails(updateDoc(doc(as('B'), 'couples/c1/agreements/g1'), { text: 'แก้ข้อความแต่ไม่รีเซ็ต' }));
  await assertFails(updateDoc(doc(as('B'), 'couples/c1/agreements/g1'), { acceptedBy: ['A', 'B', 'C'], status: 'active' }));
  await assertSucceeds(updateDoc(doc(as('B'), 'couples/c1/agreements/g1'), { acceptedBy: ['A', 'B'], status: 'active' }));
});

test('couple members cannot be swapped', async () => {
  await assertFails(updateDoc(doc(as('A'), 'couples/c1'), { members: ['A', 'C'] }));
  await assertSucceeds(updateDoc(doc(as('A'), 'couples/c1'), { since: '2025-10-12' }));
});

// ---- Added in the final-review fix pass ----

test('agreement: proposer cannot activate alone; cancel needs the other member', async () => {
  await assertFails(updateDoc(doc(as('A'), 'couples/c1/agreements/g1'), { status: 'active' }));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore() as unknown as Firestore, 'couples/c1/agreements/g2'), { text: 'x', proposedBy: 'A', acceptedBy: ['A', 'B'], version: 1, status: 'active' });
  });
  await assertFails(updateDoc(doc(as('A'), 'couples/c1/agreements/g2'), { status: 'cancel_requested', cancelRequestedBy: 'B' }));
  await assertSucceeds(updateDoc(doc(as('A'), 'couples/c1/agreements/g2'), { status: 'cancel_requested', cancelRequestedBy: 'A' }));
  await assertFails(updateDoc(doc(as('A'), 'couples/c1/agreements/g2'), { status: 'cancelled' }));
  await assertSucceeds(updateDoc(doc(as('B'), 'couples/c1/agreements/g2'), { status: 'cancelled' }));
});

test('complaint: author cannot ack own complaint; resolvedBy grows only by yourself', async () => {
  await assertFails(updateDoc(doc(as('A'), 'couples/c1/complaints/past'), { ackAt: Date.now() }));
  await assertFails(updateDoc(doc(as('B'), 'couples/c1/complaints/past'), { resolvedBy: ['A', 'B'] }));
  await assertSucceeds(updateDoc(doc(as('B'), 'couples/c1/complaints/past'), { ackAt: Date.now() }));
  await assertSucceeds(updateDoc(doc(as('B'), 'couples/c1/complaints/past'), { resolvedBy: ['B'] }));
  await assertSucceeds(updateDoc(doc(as('A'), 'couples/c1/complaints/past'), { resolvedBy: ['B', 'A'] }));
});

test('cycleShare: readable by members while active, not after the couple ends', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'couples/c1/cycleShare/A'), { name: 'A' });
    await setDoc(doc(db, 'couples/ended/cycleShare/A'), { name: 'A' });
  });
  await assertSucceeds(getDoc(doc(as('B'), 'couples/c1/cycleShare/A')));
  await assertFails(getDoc(doc(as('B'), 'couples/ended/cycleShare/A')));
  await assertFails(setDoc(doc(as('B'), 'couples/c1/cycleShare/A'), { name: 'fake' }));
});

test('private busy items must not carry a title on the couple doc', async () => {
  await assertFails(setDoc(doc(as('A'), 'couples/c1/busy/p1'), { owner: 'A', title: 'หมอฟัน', private: true }));
  await assertSucceeds(setDoc(doc(as('A'), 'couples/c1/busy/p2'), { owner: 'A', title: '', private: true }));
});

test('appointment links must be https', async () => {
  const base = { createdBy: 'A', title: 't', date: '2026-12-05', start: '19:00', end: '21:00', status: 'pending', updatedAt: 0 };
  await assertFails(setDoc(doc(as('A'), 'couples/c1/appointments/x1'), { ...base, mapsUrl: 'javascript:alert(1)' }));
  await assertSucceeds(setDoc(doc(as('A'), 'couples/c1/appointments/x2'), { ...base, mapsUrl: 'https://maps.app.goo.gl/a' }));
  await assertSucceeds(setDoc(doc(as('A'), 'couples/c1/appointments/x3'), base));
});

test('the real redeem batch and the active-couple query are allowed', async () => {
  const db = as('C');
  const batch = writeBatch(db);
  batch.set(doc(db, 'couples/GOOD22'), coupleOf('Z', 'C', 'GOOD22'));
  batch.set(doc(db, 'users/C'), { coupleId: 'GOOD22' }, { merge: true });
  batch.delete(doc(db, 'invites/GOOD22'));
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDocs(query(collection(as('A'), 'couples'), where('members', 'array-contains', 'A'), where('status', '==', 'active'))));
});

// ---- v1.1 privacy hardening ----

test('invites: strangers cannot delete someone else\'s invite', async () => {
  await assertFails(deleteDoc(doc(as('C'), 'invites/GOOD22')));
  await assertSucceeds(deleteDoc(doc(as('Z'), 'invites/GOOD22')));
});

test('couple: each member edits only their own name and photo', async () => {
  await assertFails(updateDoc(doc(as('A'), 'couples/c1'), { 'names.B': 'แก้ชื่อแฟน' }));
  await assertSucceeds(updateDoc(doc(as('A'), 'couples/c1'), { 'names.A': 'ชื่อใหม่', 'photos.A': null }));
});

test('couple: each member sets only their own mood, with valid values', async () => {
  const ok = { m: 'love', e: '🥰', note: 'คิดถึงนะ', at: Date.now() };
  await assertSucceeds(updateDoc(doc(as('A'), 'couples/c1'), { 'moods.A': ok, moodAt: Date.now() }));
  await assertSucceeds(updateDoc(doc(as('B'), 'couples/c1'), { 'moods.B': { ...ok, m: 'sleepy', e: '😴', note: '' }, moodAt: Date.now() }));
  await assertFails(updateDoc(doc(as('A'), 'couples/c1'), { 'moods.B': ok }));
  await assertFails(updateDoc(doc(as('A'), 'couples/c1'), { 'moods.A': { ...ok, m: 'angry-face' } }));
  await assertFails(updateDoc(doc(as('A'), 'couples/c1'), { 'moods.A': { ...ok, note: 'x'.repeat(81) } }));
  await assertFails(updateDoc(doc(as('A'), 'couples/c1'), { 'moods.A': { ...ok, extra: 1 } }));
  await assertFails(updateDoc(doc(as('A'), 'couples/c1'), { moodAt: 'now' }));
  await assertFails(updateDoc(doc(as('C'), 'couples/c1'), { 'moods.C': ok }));
  await assertFails(updateDoc(doc(as('A'), 'couples/ended'), { 'moods.A': ok }));
});

test('personal busy: owner writes, viewers read, everyone else is refused', async () => {
  const item = { owner: 'A', title: 'เรียน', date: '2026-12-11', start: '09:00', end: '12:00', repeat: { freq: 'none' }, exceptions: [] };
  await assertSucceeds(setDoc(doc(as('A'), 'people/A/busy/b1'), item));
  // Not shared yet: partner can't read.
  await assertFails(getDocs(collection(as('B'), 'people/A/busy')));
  await assertSucceeds(setDoc(doc(as('A'), 'people/A'), { viewers: ['B'] }));
  await assertSucceeds(getDocs(collection(as('B'), 'people/A/busy')));
  await assertSucceeds(getDoc(doc(as('B'), 'people/A')));
  await assertFails(getDocs(collection(as('C'), 'people/A/busy')));
  await assertFails(setDoc(doc(as('B'), 'people/A/busy/b2'), { ...item, owner: 'B' }));
  await assertFails(setDoc(doc(as('A'), 'people/A/busy/b3'), { ...item, owner: 'B' }));
  await assertFails(setDoc(doc(as('A'), 'people/A/busy/b4'), { ...item, private: true, title: 'ลับ' }));
  await assertFails(setDoc(doc(as('B'), 'people/A'), { viewers: ['B', 'C'] }));
  await assertFails(setDoc(doc(as('A'), 'people/A'), { viewers: ['B'], extra: 1 }));
  await assertFails(deleteDoc(doc(as('B'), 'people/A/busy/b1')));
  await assertSucceeds(deleteDoc(doc(as('A'), 'people/A/busy/b1')));
});

test('agreement accept may carry updatedAt', async () => {
  await assertSucceeds(updateDoc(doc(as('B'), 'couples/c1/agreements/g1'), { acceptedBy: ['A', 'B'], status: 'active', updatedAt: Date.now() }));
});

test('notifier state and push tokens are not readable by others', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'system/notifier'), { lastRun: 1 });
    await setDoc(doc(db, 'users/A/private/push'), { tokens: {} });
  });
  await assertFails(getDoc(doc(as('A'), 'system/notifier')));
  await assertFails(getDoc(doc(as('B'), 'users/A/private/push')));
  await assertSucceeds(getDoc(doc(as('A'), 'users/A/private/push')));
});

// ---- timetable ----

test('timetable: course items follow the normal busy rules; the timetable doc is owner-only', async () => {
  const item = { owner: 'A', title: 'CN201 Data Structures', private: false, date: '2027-01-18', allDay: false, start: '09:30', end: '12:30', repeat: { freq: 'weekly', days: [1], until: '2027-05-08' }, exceptions: [], termId: 't1', courseId: 'c1', sessionId: 's1', color: '#E5484D' };
  await assertSucceeds(setDoc(doc(as('A'), 'couples/c1/busy/crs_t1_c1_s1'), item));
  await assertFails(setDoc(doc(as('A'), 'couples/c1/busy/crs_t1_c1_s2'), { ...item, private: true }));        // private but titled
  await assertSucceeds(setDoc(doc(as('A'), 'couples/c1/busy/crs_t1_c1_s2'), { ...item, private: true, title: '' }));
  await assertFails(setDoc(doc(as('B'), 'couples/c1/busy/crs_t1_c1_s1'), { ...item, owner: 'B', title: 'hijack' }));
  await assertSucceeds(setDoc(doc(as('A'), 'users/A/private/timetable'), { semester: null, courses: {}, archived: [] }));
  await assertFails(getDoc(doc(as('B'), 'users/A/private/timetable')));
});
