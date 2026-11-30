import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, Timestamp, updateDoc, where, type Firestore } from 'firebase/firestore';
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

const coupleOf = (a: string, b: string, inviteCode: string) => ({ members: [a, b], inviteCode, status: 'active', names: {}, photos: {}, since: null });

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
  await assertFails(setDoc(doc(as('Z'), 'couples/x'), coupleOf('Z', 'Z', 'GOOD22')));   // self
  await assertFails(setDoc(doc(as('C'), 'couples/x'), coupleOf('Y', 'C', 'GOOD22')));   // invite is from Z, not Y
  await assertFails(setDoc(doc(as('C'), 'couples/x'), coupleOf('Z', 'C', 'OLD222')));   // expired
  await assertFails(setDoc(doc(as('C'), 'couples/x'), coupleOf('Z', 'D', 'GOOD22')));   // writing someone else in
  await assertSucceeds(setDoc(doc(as('C'), 'couples/x'), coupleOf('Z', 'C', 'GOOD22')));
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
  await assertSucceeds(setDoc(doc(as('B'), 'couples/c1/busy/e3'), { owner: 'B', title: 'ทำงาน', private: true }));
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
