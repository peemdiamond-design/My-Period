import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, deleteField, doc, getDoc, setDoc, Timestamp, updateDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, test } from 'vitest';

let env: RulesTestEnvironment;
const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const HOUR = 3600_000;

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-fanflow-family', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(async () => { await env.cleanup(); });

// f1: P (admin), M (member), K (child). Outsider: X.
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'families/f1'), {
      name: 'บ้านเรา', members: ['P', 'M', 'K'], roles: { P: 'admin', M: 'member', K: 'child' },
      names: { P: 'พ่อ', M: 'แม่', K: 'น้อง' }, photos: {}, status: 'active', createdBy: 'P',
    });
    await setDoc(doc(db, 'familyInvites/JOIN22'), { fid: 'f1', role: 'member', by: 'P', expiresAt: Timestamp.fromMillis(Date.now() + HOUR) });
    await setDoc(doc(db, 'familyInvites/KID222'), { fid: 'f1', role: 'child', by: 'P', expiresAt: Timestamp.fromMillis(Date.now() + HOUR) });
    await setDoc(doc(db, 'familyInvites/OLD222'), { fid: 'f1', role: 'member', by: 'P', expiresAt: Timestamp.fromMillis(Date.now() - HOUR) });
    await setDoc(doc(db, 'families/f1/fchores/c1'), { title: 'ล้างจาน', assignees: ['K'], rotate: 'none', startKey: '2026-12-10', doneLog: {}, by: 'P' });
    await setDoc(doc(db, 'families/f1/fevents/e1'), { title: 'กินข้าว', date: '2026-12-12', start: '18:00', end: '20:00', by: 'M', rsvp: { M: 'yes' } });
    await setDoc(doc(db, 'families/f1/frules/r1'), { text: 'ไม่เล่นมือถือตอนกินข้าว', by: 'P', votes: ['P'], status: 'proposed' });
    await setDoc(doc(db, 'families/f1/fsuggestions/later'), { text: 'x', deliverAt: Timestamp.fromMillis(Date.now() + HOUR) });
    await setDoc(doc(db, 'families/f1/fsuggestions/now'), { text: 'y', deliverAt: Timestamp.fromMillis(Date.now() - HOUR) });
  });
});

test('create: I start alone as admin', async () => {
  const base = { name: 'บ้านใหม่', members: ['X'], roles: { X: 'admin' }, names: { X: 'x' }, photos: { X: null }, status: 'active', createdBy: 'X' };
  await assertSucceeds(setDoc(doc(as('X'), 'families/n1'), base));
  await assertFails(setDoc(doc(as('X'), 'families/n2'), { ...base, members: ['X', 'Y'] }));
  await assertFails(setDoc(doc(as('X'), 'families/n3'), { ...base, roles: { X: 'member' } }));
  await assertFails(setDoc(doc(as('X'), 'families/n4'), { ...base, name: '' }));
});

test('only members read the family and its data', async () => {
  await assertSucceeds(getDoc(doc(as('K'), 'families/f1')));
  await assertFails(getDoc(doc(as('X'), 'families/f1')));
  await assertFails(getDoc(doc(as('X'), 'families/f1/fchores/c1')));
});

test('join needs a live invite for this family and takes its role', async () => {
  const join = (code: string, role: string) => ({ members: ['P', 'M', 'K', 'X'], [`roles.X`]: role, [`names.X`]: 'x', joinCode: code });
  await assertFails(updateDoc(doc(as('X'), 'families/f1'), join('OLD222', 'member')));
  await assertFails(updateDoc(doc(as('X'), 'families/f1'), join('KID222', 'admin')));
  await assertFails(updateDoc(doc(as('X'), 'families/f1'), { ...join('JOIN22', 'member'), members: ['P', 'M', 'K', 'X', 'Y'] }));
  await assertSucceeds(updateDoc(doc(as('X'), 'families/f1'), join('KID222', 'child')));
});

test('family is capped at 8 members', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore() as unknown as Firestore, 'families/f1'), { members: ['P', 'M', 'K', 'a', 'b', 'c', 'd', 'e'] });
  });
  await assertFails(updateDoc(doc(as('X'), 'families/f1'), { members: ['P', 'M', 'K', 'a', 'b', 'c', 'd', 'e', 'X'], 'roles.X': 'member', joinCode: 'JOIN22' }));
});

test('own card, mood and presence only', async () => {
  await assertSucceeds(updateDoc(doc(as('K'), 'families/f1'), { 'presence.K': { s: 'home', at: 1 }, presenceAt: 1 }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1'), { 'presence.M': { s: 'home', at: 1 } }));
  await assertSucceeds(updateDoc(doc(as('M'), 'families/f1'), { 'moods.M': { m: 'happy', e: '😊', note: '', at: 2 }, moodAt: 2 }));
  await assertFails(updateDoc(doc(as('M'), 'families/f1'), { name: 'ของแม่' }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1'), { 'roles.K': 'admin' }));
});

test('admin renames, changes roles and removes; must keep an admin', async () => {
  await assertSucceeds(updateDoc(doc(as('P'), 'families/f1'), { name: 'บ้านพงษ์เพชร', 'roles.M': 'admin' }));
  await assertSucceeds(updateDoc(doc(as('P'), 'families/f1'), { members: ['P', 'M'], 'roles.K': deleteField() }));
  await assertFails(updateDoc(doc(as('P'), 'families/f1'), { 'roles.P': 'member', 'roles.M': 'member' }));
  await assertFails(updateDoc(doc(as('P'), 'families/f1'), { members: ['P', 'M', 'X'], 'roles.X': 'member' }));
});

test('leave: only myself', async () => {
  await assertSucceeds(updateDoc(doc(as('M'), 'families/f1'), { members: ['P', 'K'], 'roles.M': deleteField(), 'names.M': deleteField() }));
  // Removing someone else is not leaving.
  await assertFails(updateDoc(doc(as('K'), 'families/f1'), { members: ['K'], 'roles.P': deleteField() }));
});

test('children cannot create chores, dates or rules, but can tick chores done', async () => {
  const chore = { title: 'ทิ้งขยะ', assignees: ['K'], rotate: 'daily', startKey: '2026-12-10', doneLog: {}, by: 'K' };
  await assertFails(setDoc(doc(as('K'), 'families/f1/fchores/k'), chore));
  await assertSucceeds(setDoc(doc(as('M'), 'families/f1/fchores/m'), { ...chore, by: 'M' }));
  await assertFails(setDoc(doc(as('K'), 'families/f1/fdates/d'), { title: 'วันเกิด', monthDay: '05-01', kind: 'birthday', by: 'K' }));
  await assertSucceeds(setDoc(doc(as('M'), 'families/f1/fdates/d'), { title: 'วันเกิด', monthDay: '05-01', kind: 'birthday', by: 'M' }));
  await assertFails(setDoc(doc(as('M'), 'families/f1/fdates/bad'), { title: 'x', monthDay: '13-01', kind: 'birthday', by: 'M' }));
  await assertSucceeds(updateDoc(doc(as('K'), 'families/f1/fchores/c1'), { 'doneLog.2026-12-10': 'K', doneDay: '2026-12-10' }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1/fchores/c1'), { 'doneLog.2026-12-11': 'M', doneDay: '2026-12-11' }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1/fchores/c1'), { title: 'เปลี่ยน' }));
});

test('events: anyone sets only their own RSVP', async () => {
  await assertSucceeds(updateDoc(doc(as('K'), 'families/f1/fevents/e1'), { 'rsvp.K': 'maybe' }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1/fevents/e1'), { 'rsvp.M': 'no' }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1/fevents/e1'), { title: 'เปลี่ยน' }));
  await assertSucceeds(updateDoc(doc(as('M'), 'families/f1/fevents/e1'), { title: 'กินข้าวนอกบ้าน' }));
  await assertFails(setDoc(doc(as('X'), 'families/f1/fevents/x'), { title: 'x', date: '2026-12-12', start: '1', end: '2', by: 'X', rsvp: {} }));
});

test('house rules turn active only with half the family', async () => {
  await assertFails(updateDoc(doc(as('M'), 'families/f1/frules/r1'), { votes: ['P', 'M', 'K'] }));
  await assertSucceeds(updateDoc(doc(as('M'), 'families/f1/frules/r1'), { votes: ['P', 'M'], status: 'active' }));
});

test('suggestions stay hidden until delivery; anonymous ones carry no author', async () => {
  await assertFails(getDoc(doc(as('M'), 'families/f1/fsuggestions/later')));
  await assertSucceeds(getDoc(doc(as('M'), 'families/f1/fsuggestions/now')));
  const at = Timestamp.fromMillis(Date.now());
  await assertSucceeds(setDoc(doc(as('K'), 'families/f1/fsuggestions/a'), { text: 'อยากไปทะเล', deliverAt: at }));
  await assertFails(setDoc(doc(as('K'), 'families/f1/fsuggestions/b'), { text: 'x', author: 'M', deliverAt: at }));
});

test('invites: only admins, at most about a week', async () => {
  const inv = (by: string, ms: number) => ({ fid: 'f1', role: 'member', by, expiresAt: Timestamp.fromMillis(Date.now() + ms) });
  await assertSucceeds(setDoc(doc(as('P'), 'familyInvites/NEW222'), inv('P', 7 * 24 * HOUR)));
  await assertFails(setDoc(doc(as('M'), 'familyInvites/NEW333'), inv('M', HOUR)));
  await assertFails(setDoc(doc(as('P'), 'familyInvites/NEW444'), inv('P', 30 * 24 * HOUR)));
  await assertSucceeds(deleteDoc(doc(as('P'), 'familyInvites/NEW222')));
});

test('thanks and shopping', async () => {
  await assertSucceeds(setDoc(doc(as('K'), 'families/f1/fthanks/t'), { from: 'K', to: 'M', text: 'ขอบคุณที่ทำกับข้าว' }));
  await assertFails(setDoc(doc(as('K'), 'families/f1/fthanks/t2'), { from: 'K', to: 'X', text: 'x' }));
  await assertSucceeds(setDoc(doc(as('K'), 'families/f1/fshopping/s'), { text: 'นม', by: 'K', done: false }));
  await assertSucceeds(updateDoc(doc(as('M'), 'families/f1/fshopping/s'), { done: true, doneBy: 'M' }));
  await assertFails(updateDoc(doc(as('M'), 'families/f1/fshopping/s'), { text: 'ไข่' }));
});

test('the last one in (an admin) may empty and delete the family; nobody else can', async () => {
  // Not alone yet: deleting the family or someone else's thanks is refused.
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'families/f1/fthanks/t1'), { from: 'K', to: 'M', text: 'x' });
    await setDoc(doc(db, 'families/f1/fpings/p1'), { by: 'M', kind: 'shop' });
  });
  await assertFails(deleteDoc(doc(as('P'), 'families/f1')));
  await assertFails(deleteDoc(doc(as('P'), 'families/f1/fthanks/t1')));
  await assertFails(deleteDoc(doc(as('P'), 'families/f1/fpings/p1')));
  await assertFails(getDoc(doc(as('P'), 'families/f1/fsuggestions/later')));
  // Alone now.
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore() as unknown as Firestore, 'families/f1'), { members: ['P'], roles: { P: 'admin' } });
  });
  await assertSucceeds(getDoc(doc(as('P'), 'families/f1/fsuggestions/later')));
  await assertSucceeds(deleteDoc(doc(as('P'), 'families/f1/fsuggestions/later')));
  await assertSucceeds(deleteDoc(doc(as('P'), 'families/f1/fthanks/t1')));
  await assertSucceeds(deleteDoc(doc(as('P'), 'families/f1/fpings/p1')));
  await assertFails(deleteDoc(doc(as('X'), 'families/f1')));
  await assertSucceeds(deleteDoc(doc(as('P'), 'families/f1')));
});

test('exam sharing is each member’s own switch', async () => {
  await assertSucceeds(updateDoc(doc(as('K'), 'families/f1'), { 'examShare.K': true }));
  await assertFails(updateDoc(doc(as('P'), 'families/f1'), { 'examShare.K': false }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1'), { 'examShare.K': 'yes' }));
});

test('admins cannot set other people’s mood, presence or name', async () => {
  await assertFails(updateDoc(doc(as('P'), 'families/f1'), { 'moods.K': { m: 'happy', e: '😊', note: '', at: 1 } }));
  await assertFails(updateDoc(doc(as('P'), 'families/f1'), { 'presence.K': { s: 'home', at: 1 } }));
  await assertFails(updateDoc(doc(as('P'), 'families/f1'), { 'names.K': 'x' }));
});

test('pantry: everyone adds and taps −/+; kids cannot edit details or delete; outsiders see nothing', async () => {
  const milk = { name: 'นมจืด', qty: 2, unit: 'กล่อง', place: 'fridge', expiry: '2026-12-14', low: 1, by: 'K', updatedBy: 'K' };
  await assertSucceeds(setDoc(doc(as('K'), 'families/f1/fpantry/p1'), milk));
  await assertFails(setDoc(doc(as('K'), 'families/f1/fpantry/p2'), { ...milk, by: 'P' }));
  await assertFails(setDoc(doc(as('M'), 'families/f1/fpantry/p3'), { ...milk, by: 'M', updatedBy: 'M', qty: -1 }));
  await assertFails(setDoc(doc(as('M'), 'families/f1/fpantry/p4'), { ...milk, by: 'M', updatedBy: 'M', place: 'roof' }));
  await assertFails(setDoc(doc(as('M'), 'families/f1/fpantry/p5'), { ...milk, by: 'M', updatedBy: 'M', expiry: 'soon' }));
  await assertFails(setDoc(doc(as('M'), 'families/f1/fpantry/p6'), { ...milk, by: 'M', updatedBy: 'M', secret: 1 }));
  await assertSucceeds(setDoc(doc(as('M'), 'families/f1/fpantry/p7'), { ...milk, by: 'M', updatedBy: 'M', cat: 'drink' }));
  await assertFails(setDoc(doc(as('M'), 'families/f1/fpantry/p8'), { ...milk, by: 'M', updatedBy: 'M', cat: 'toys' }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1/fpantry/p7'), { cat: 'food', updatedBy: 'K' }));
  await assertFails(getDoc(doc(as('X'), 'families/f1/fpantry/p1')));
  await assertSucceeds(getDoc(doc(as('M'), 'families/f1/fpantry/p1')));
  // Kid: quantity only.
  await assertSucceeds(updateDoc(doc(as('K'), 'families/f1/fpantry/p1'), { qty: 1, updatedBy: 'K' }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1/fpantry/p1'), { expiry: '2027-01-01', updatedBy: 'K' }));
  await assertFails(updateDoc(doc(as('K'), 'families/f1/fpantry/p1'), { qty: 0, updatedBy: 'M' }));
  await assertFails(deleteDoc(doc(as('K'), 'families/f1/fpantry/p1')));
  // Adults: details and delete.
  await assertSucceeds(updateDoc(doc(as('M'), 'families/f1/fpantry/p1'), { name: 'นมจืดเมจิ', expiry: '2026-12-20', low: 2, updatedBy: 'M' }));
  await assertFails(updateDoc(doc(as('M'), 'families/f1/fpantry/p1'), { by: 'M', updatedBy: 'M' }));
  await assertSucceeds(deleteDoc(doc(as('M'), 'families/f1/fpantry/p1')));
});
