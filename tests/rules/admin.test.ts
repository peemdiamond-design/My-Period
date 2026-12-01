import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, setDoc, Timestamp, updateDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, test } from 'vitest';

let env: RulesTestEnvironment;
const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const admin = () => env.authenticatedContext('ADM', { admin: true }).firestore() as unknown as Firestore;
const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore;
const HOUR = 3600_000;

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-fanflow-admin', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'users/A'), { nickname: 'A', coupleId: 'c1' });
    await setDoc(doc(db, 'users/A/private/cycle'), { entries: {} });
    await setDoc(doc(db, 'couples/c1'), { members: ['A', 'B'], status: 'active', names: {}, photos: {}, since: null });
    await setDoc(doc(db, 'couples/c1/complaints/past'), { author: 'A', text: 'x', deliverAt: Timestamp.fromMillis(Date.now() - HOUR), resolvedBy: [] });
    await setDoc(doc(db, 'couples/c1/busy/e1'), { owner: 'A', title: 'เรียน', private: false });
    await setDoc(doc(db, 'invites/GOOD22'), { from: 'Z', name: 'Z', photo: null, expiresAt: Timestamp.fromMillis(Date.now() + HOUR) });
    await setDoc(doc(db, 'config/app'), { minBuild: 0 });
    await setDoc(doc(db, 'feedback/f1'), { uid: 'A', kind: 'bug', text: 'พัง', status: 'new', createdAt: 1 });
    await setDoc(doc(db, 'adminRequests/r1'), { action: 'lookup', target: 'a@b.co', by: 'ADM', status: 'queued', createdAt: 1 });
    await setDoc(doc(db, 'adminLog/l1'), { by: 'ADM', action: 'x', at: 1 });
    await setDoc(doc(db, 'admin/stats'), { users: 3 });
  });
});

const fb = (over: Record<string, unknown> = {}) => ({ uid: 'A', kind: 'idea', text: 'อยากได้โหมดมืด', status: 'new', appBuild: 1, createdAt: 2, ...over });
const req = (over: Record<string, unknown> = {}) => ({ action: 'lookup', target: 'a@b.co', by: 'ADM', status: 'queued', createdAt: 2, ...over });

test('config/app: anyone reads, only admin writes', async () => {
  await assertSucceeds(getDoc(doc(anon(), 'config/app')));
  await assertSucceeds(getDoc(doc(as('A'), 'config/app')));
  await assertFails(setDoc(doc(as('A'), 'config/app'), { minBuild: 9 }));
  await assertSucceeds(setDoc(doc(admin(), 'config/app'), { minBuild: 9 }));
});

test('feedback: users only send, with limits; admin reads and marks done', async () => {
  await assertSucceeds(setDoc(doc(as('A'), 'feedback/n1'), fb()));
  await assertFails(setDoc(doc(as('A'), 'feedback/n2'), fb({ uid: 'B' })));
  await assertFails(setDoc(doc(as('A'), 'feedback/n3'), fb({ kind: 'spam' })));
  await assertFails(setDoc(doc(as('A'), 'feedback/n4'), fb({ text: '' })));
  await assertFails(setDoc(doc(as('A'), 'feedback/n5'), fb({ text: 'x'.repeat(1001) })));
  await assertFails(setDoc(doc(as('A'), 'feedback/n6'), fb({ status: 'done' })));
  await assertFails(setDoc(doc(as('A'), 'feedback/n7'), fb({ extra: 1 })));
  await assertFails(setDoc(doc(anon(), 'feedback/n8'), fb()));
  await assertFails(getDoc(doc(as('A'), 'feedback/f1')));
  await assertSucceeds(getDoc(doc(admin(), 'feedback/f1')));
  await assertSucceeds(updateDoc(doc(admin(), 'feedback/f1'), { status: 'done' }));
  await assertFails(updateDoc(doc(admin(), 'feedback/f1'), { text: 'แก้' }));
  await assertFails(deleteDoc(doc(admin(), 'feedback/f1')));
});

test('adminRequests: only admins queue, as themselves; nobody edits from the client', async () => {
  await assertSucceeds(setDoc(doc(admin(), 'adminRequests/n1'), req()));
  await assertFails(setDoc(doc(admin(), 'adminRequests/n2'), req({ by: 'OTHER' })));
  await assertFails(setDoc(doc(admin(), 'adminRequests/n3'), req({ status: 'done' })));
  await assertFails(setDoc(doc(admin(), 'adminRequests/n4'), req({ result: { ok: true } })));
  await assertFails(setDoc(doc(as('A'), 'adminRequests/n5'), req({ by: 'A' })));
  await assertFails(getDoc(doc(as('A'), 'adminRequests/r1')));
  await assertSucceeds(getDoc(doc(admin(), 'adminRequests/r1')));
  await assertFails(updateDoc(doc(admin(), 'adminRequests/r1'), { status: 'done' }));
  await assertFails(deleteDoc(doc(admin(), 'adminRequests/r1')));
});

test('adminLog is append-only and admin-only', async () => {
  await assertSucceeds(addDoc(collection(admin(), 'adminLog'), { by: 'ADM', action: 'config', at: 3 }));
  await assertFails(addDoc(collection(admin(), 'adminLog'), { by: 'SOMEONE', action: 'config', at: 3 }));
  await assertFails(addDoc(collection(as('A'), 'adminLog'), { by: 'A', action: 'config', at: 3 }));
  await assertFails(updateDoc(doc(admin(), 'adminLog/l1'), { action: 'y' }));
  await assertFails(deleteDoc(doc(admin(), 'adminLog/l1')));
  await assertFails(getDoc(doc(as('A'), 'adminLog/l1')));
  await assertSucceeds(getDocs(collection(admin(), 'adminLog')));
});

test('admin/** stats: admin reads, nobody writes from the client', async () => {
  await assertSucceeds(getDoc(doc(admin(), 'admin/stats')));
  await assertFails(getDoc(doc(as('A'), 'admin/stats')));
  await assertFails(setDoc(doc(admin(), 'admin/stats'), { users: 0 }));
  await assertFails(setDoc(doc(admin(), 'admin/stats/days/2026-12-01'), { users: 0 }));
});

test('admins can NOT read anyone\'s private data or couple content', async () => {
  await assertFails(getDoc(doc(admin(), 'users/A')));
  await assertFails(getDoc(doc(admin(), 'users/A/private/cycle')));
  await assertFails(getDoc(doc(admin(), 'couples/c1')));
  await assertFails(getDoc(doc(admin(), 'couples/c1/complaints/past')));
  await assertFails(getDoc(doc(admin(), 'couples/c1/busy/e1')));
  await assertFails(getDocs(collection(admin(), 'invites')));
  await assertFails(getDocs(collection(admin(), 'users')));
});
