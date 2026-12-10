import {
  addDoc, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp,
  getDocs, increment, Timestamp, updateDoc, where, writeBatch, type DocumentData, type DocumentReference,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../../lib/firebase';
import { generateCode } from '../couple/inviteCode';
import type { MoodEntry } from '../mood/moods';
import {
  INVITE_TTL_MS, MAX_MEMBERS, sanitizeName, votesNeeded,
  type Chore, type DateKind, type Family, type FamilyEvent, type FamilyThanks, type HouseRule, type ImportantDate,
  type Role, type Rotate, type Rsvp, type ShopItem, type Suggestion,
} from './model';
import { catOf, CATS, MAX_QTY, NAME_MAX, onList, PLACES, restock, sameName, UNIT_MAX, type Cat, type PantryItem, type Place } from './pantry';

const famRef = (fid: string) => doc(db, 'families', fid);
/** Every list inside a family; purge() empties all of them. */
export const FAMILY_SUBS = ['fevents', 'fchores', 'fshopping', 'fpings', 'fdates', 'frules', 'fsuggestions', 'fthanks', 'fpantry'] as const;
const sub = (fid: string, name: string) => collection(db, 'families', fid, name);
const ms = (v: unknown): number => (v instanceof Timestamp ? v.toMillis() : typeof v === 'number' ? v : 0);

export { FamilyJoinError, JOIN_ERROR_TH } from './joinErrors';
import { FamilyJoinError } from './joinErrors';

export const familyRepo = {
  async create(uid: string, name: string, myName: string, photo: string | null): Promise<string> {
    const ref = doc(collection(db, 'families'));
    const b = writeBatch(db);
    b.set(ref, {
      name: sanitizeName(name) || 'บ้านเรา', members: [uid], roles: { [uid]: 'admin' },
      names: { [uid]: myName }, photos: { [uid]: photo }, status: 'active', createdBy: uid, createdAt: serverTimestamp(),
    });
    await b.commit();
    return ref.id;
  },

  watchMine(uid: string, cb: (list: Family[]) => void) {
    const q = query(collection(db, 'families'), where('members', 'array-contains', uid), where('status', '==', 'active'));
    return onSnapshot(q, (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Family, 'id'>) })).sort((a, b) => a.name.localeCompare(b.name, 'th'))),
      (e) => { console.warn('families listener failed', e); cb([]); });
  },

  async createInvite(fid: string, uid: string, role: Role): Promise<{ code: string; expiresAt: number }> {
    const code = generateCode();
    const expiresAt = Date.now() + INVITE_TTL_MS;
    const b = writeBatch(db);
    b.set(doc(db, 'familyInvites', code), { fid, role, by: uid, expiresAt: Timestamp.fromMillis(expiresAt), createdAt: serverTimestamp() });
    await b.commit();
    return { code, expiresAt };
  },
  deleteInvite(code: string) { return deleteDoc(doc(db, 'familyInvites', code)); },

  async join(code: string, me: { uid: string; name: string; photo: string | null }): Promise<string> {
    const inv = (await getDoc(doc(db, 'familyInvites', code))).data() as { fid: string; role: Role; expiresAt: Timestamp } | undefined;
    if (!inv) throw new FamilyJoinError('missing');
    if (inv.expiresAt.toMillis() < Date.now()) throw new FamilyJoinError('expired');
    // Non-members can't read the family, so the write itself is the check; map its refusal to a reason.
    try {
      await updateDoc(famRef(inv.fid), {
        members: arrayUnion(me.uid), [`roles.${me.uid}`]: inv.role, [`names.${me.uid}`]: me.name, [`photos.${me.uid}`]: me.photo, joinCode: code,
      });
    } catch (e) {
      try { const f = await getDoc(famRef(inv.fid)); if (f.exists() && (f.data().members as string[]).includes(me.uid)) throw new FamilyJoinError('already'); } catch (x) { if (x instanceof FamilyJoinError) throw x; }
      console.warn('family join failed', e);
      throw new FamilyJoinError('full');
    }
    return inv.fid;
  },

  /**
   * Leaving. The last one out deletes the whole family (every list in it, then the family itself);
   * if that fails, the family is just closed, which nobody can read or join. A last admin leaving
   * others behind hands admin to the next member first.
   */
  async leave(f: Family, uid: string): Promise<'left' | 'deleted' | 'closed'> {
    const rest = f.members.filter((m) => m !== uid);
    if (!rest.length) {
      try { await familyRepo.purge(f.id); return 'deleted'; } catch (e) { console.warn('family purge failed', e); }
    }
    if (rest.length && f.roles[uid] === 'admin' && !rest.some((m) => f.roles[m] === 'admin')) {
      const heir = rest.find((m) => f.roles[m] === 'member') ?? rest[0];
      await updateDoc(famRef(f.id), { [`roles.${heir}`]: 'admin' });
    }
    await updateDoc(famRef(f.id), {
      members: rest, [`roles.${uid}`]: deleteField(), [`names.${uid}`]: deleteField(), [`photos.${uid}`]: deleteField(),
      [`moods.${uid}`]: deleteField(), [`presence.${uid}`]: deleteField(), [`examShare.${uid}`]: deleteField(),
      ...(rest.length ? {} : { status: 'ended' }),
    });
    return rest.length ? 'left' : 'closed';
  },

  /** Deletes everything in a family I'm the only member (and admin) of, then the family doc. */
  async purge(fid: string) {
    const refs: DocumentReference[] = [];
    for (const name of FAMILY_SUBS) refs.push(...(await getDocs(sub(fid, name))).docs.map((d) => d.ref));
    for (let i = 0; i < refs.length; i += 400) {
      const b = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => b.delete(r));
      await b.commit();
    }
    await deleteDoc(famRef(fid));
  },

  rename(fid: string, name: string) { return updateDoc(famRef(fid), { name: sanitizeName(name) }); },
  setRole(fid: string, uid: string, role: Role) { return updateDoc(famRef(fid), { [`roles.${uid}`]: role }); },
  removeMember(f: Family, uid: string) {
    return updateDoc(famRef(f.id), {
      members: f.members.filter((m) => m !== uid), [`roles.${uid}`]: deleteField(), [`names.${uid}`]: deleteField(),
      [`photos.${uid}`]: deleteField(), [`moods.${uid}`]: deleteField(), [`presence.${uid}`]: deleteField(),
      [`examShare.${uid}`]: deleteField(),
    });
  },
  setExamShare(fid: string, uid: string, on: boolean) { return updateDoc(famRef(fid), { [`examShare.${uid}`]: on }); },
  updateMyCard(fid: string, uid: string, name: string, photo: string | null) {
    return updateDoc(famRef(fid), { [`names.${uid}`]: name, [`photos.${uid}`]: photo });
  },
  setMyMood(fid: string, uid: string, entry: MoodEntry) {
    return updateDoc(famRef(fid), { [`moods.${uid}`]: entry, moodAt: entry.at });
  },
  setPresence(fid: string, uid: string, s: 'home' | 'out') {
    const at = Date.now();
    return updateDoc(famRef(fid), { [`presence.${uid}`]: { s, at }, presenceAt: at });
  },

  // ---- events ----
  addEvent(fid: string, uid: string, e: { title: string; date: string; start: string; end: string; place?: string }) {
    return addDoc(sub(fid, 'fevents'), { ...e, place: e.place ?? '', by: uid, rsvp: { [uid]: 'yes' }, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  },
  updateEvent(fid: string, id: string, e: { title: string; date: string; start: string; end: string; place?: string }) {
    return updateDoc(doc(sub(fid, 'fevents'), id), { ...e, place: e.place ?? '', updatedAt: serverTimestamp() });
  },
  rsvp(fid: string, id: string, uid: string, r: Rsvp) { return updateDoc(doc(sub(fid, 'fevents'), id), { [`rsvp.${uid}`]: r, rsvpAt: serverTimestamp() }); },
  removeEvent(fid: string, id: string) { return deleteDoc(doc(sub(fid, 'fevents'), id)); },

  // ---- chores ----
  addChore(fid: string, uid: string, c: { title: string; assignees: string[]; rotate: Rotate; startKey: string }) {
    return addDoc(sub(fid, 'fchores'), { ...c, doneLog: {}, by: uid, updatedAt: serverTimestamp() });
  },
  updateChore(fid: string, id: string, c: { title: string; assignees: string[]; rotate: Rotate; startKey: string }) {
    return updateDoc(doc(sub(fid, 'fchores'), id), { ...c, updatedAt: serverTimestamp() });
  },
  tickChore(fid: string, id: string, dayKey: string, uid: string, done: boolean) {
    return updateDoc(doc(sub(fid, 'fchores'), id), { [`doneLog.${dayKey}`]: done ? uid : deleteField(), doneDay: dayKey, doneAt: serverTimestamp() });
  },
  removeChore(fid: string, id: string) { return deleteDoc(doc(sub(fid, 'fchores'), id)); },

  // ---- shopping ----
  addShop(fid: string, uid: string, text: string) { return addDoc(sub(fid, 'fshopping'), { text: text.trim().slice(0, 80), by: uid, done: false, createdAt: serverTimestamp() }); },
  setShopDone(fid: string, id: string, uid: string, done: boolean) {
    return updateDoc(doc(sub(fid, 'fshopping'), id), done ? { done, doneBy: uid, doneAt: serverTimestamp() } : { done, doneBy: deleteField(), doneAt: deleteField() });
  },
  removeShop(fid: string, id: string) { return deleteDoc(doc(sub(fid, 'fshopping'), id)); },
  // ---- pantry (ของในบ้าน) ----
  addPantry(fid: string, uid: string, x: PantryDraft) {
    return addDoc(sub(fid, 'fpantry'), { ...cleanPantry(x), by: uid, updatedBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  },
  editPantry(fid: string, id: string, uid: string, x: PantryDraft) {
    return updateDoc(doc(sub(fid, 'fpantry'), id), { ...cleanPantry(x), ...(x.expiry ? {} : { expiry: deleteField() }), updatedBy: uid, updatedAt: serverTimestamp() });
  },
  /** −1 / +1. Uses increment so two people tapping at once both count. */
  bumpPantry(fid: string, item: PantryItem, uid: string, delta: number) {
    const next = Math.max(0, Math.min(MAX_QTY, item.qty + delta));
    if (next === item.qty) return Promise.resolve();
    return updateDoc(doc(sub(fid, 'fpantry'), item.id), { qty: delta < 0 && next === 0 ? 0 : increment(next - item.qty), updatedBy: uid, updatedAt: serverTimestamp() });
  },
  removePantry(fid: string, id: string) { return deleteDoc(doc(sub(fid, 'fpantry'), id)); },
  /** Bought something: add it to the house, or top up the matching item (earliest expiry wins). */
  async stockUp(fid: string, uid: string, pantry: PantryItem[], x: PantryDraft) {
    const cur = pantry.find((p) => sameName(p.name, x.name));
    if (!cur) return familyRepo.addPantry(fid, uid, x);
    const r = restock(cur, x.qty, x.expiry);
    return updateDoc(doc(sub(fid, 'fpantry'), cur.id), { qty: r.qty, ...(r.expiry ? { expiry: r.expiry } : { expiry: deleteField() }), updatedBy: uid, updatedAt: serverTimestamp() });
  },
  /** Low stock → onto the shopping list, unless it's already there. Returns whether it was added. */
  async addToListIfMissing(fid: string, uid: string, name: string, open: ShopItem[]) {
    if (onList(name, open)) return false;
    await familyRepo.addShop(fid, uid, name);
    return true;
  },
  pingShop(fid: string, uid: string) { return addDoc(sub(fid, 'fpings'), { kind: 'shop', by: uid, createdAt: serverTimestamp() }); },

  // ---- dates ----
  addDate(fid: string, uid: string, d: { title: string; monthDay: string; year?: number; kind: DateKind }) {
    return addDoc(sub(fid, 'fdates'), { title: d.title, monthDay: d.monthDay, kind: d.kind, ...(d.year ? { year: d.year } : {}), by: uid });
  },
  removeDate(fid: string, id: string) { return deleteDoc(doc(sub(fid, 'fdates'), id)); },

  // ---- house rules ----
  addRule(f: Family, uid: string, text: string) {
    return addDoc(sub(f.id, 'frules'), { text: text.trim().slice(0, 120), by: uid, votes: [uid], status: votesNeeded(f.members.length) <= 1 ? 'active' : 'proposed', updatedAt: serverTimestamp() });
  },
  voteRule(f: Family, r: HouseRule, uid: string) {
    const votes = [...new Set([...r.votes, uid])];
    return updateDoc(doc(sub(f.id, 'frules'), r.id), { votes: arrayUnion(uid), status: votes.length >= votesNeeded(f.members.length) ? 'active' : r.status, updatedAt: serverTimestamp() });
  },
  removeRule(fid: string, id: string) { return deleteDoc(doc(sub(fid, 'frules'), id)); },

  // ---- suggestions ----
  addSuggestion(fid: string, uid: string, text: string, anonymous: boolean, deliverAt: number) {
    return addDoc(sub(fid, 'fsuggestions'), { text: text.trim().slice(0, 500), ...(anonymous ? {} : { author: uid }), deliverAt: Timestamp.fromMillis(deliverAt), createdAt: serverTimestamp() });
  },
  removeSuggestion(fid: string, id: string) { return deleteDoc(doc(sub(fid, 'fsuggestions'), id)); },

  // ---- thanks ----
  addThanks(fid: string, uid: string, to: string, text: string) { return addDoc(sub(fid, 'fthanks'), { from: uid, to, text: text.trim().slice(0, 200), createdAt: serverTimestamp() }); },
  removeThanks(fid: string, id: string) { return deleteDoc(doc(sub(fid, 'fthanks'), id)); },
};

export const MAX = MAX_MEMBERS;

/** Live list of a family subcollection. */
function useSub<T>(fid: string | undefined, name: string, map: (id: string, d: DocumentData) => T, order?: string): T[] {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    if (!fid) { setItems([]); return; }
    const q = order ? query(sub(fid, name), orderBy(order, 'desc')) : sub(fid, name);
    return onSnapshot(q, (s) => setItems(s.docs.map((d) => map(d.id, d.data()))), (e) => { console.warn(`${name} listener failed`, e); setItems([]); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fid, name, order]);
  return items;
}

export const useFamilyEvents = (fid?: string) => useSub<FamilyEvent>(fid, 'fevents', (id, d) => ({ id, title: d.title, date: d.date, start: d.start, end: d.end, place: d.place || undefined, by: d.by, rsvp: d.rsvp ?? {}, createdAt: ms(d.createdAt), updatedAt: ms(d.updatedAt) }));
export const useChores = (fid?: string) => useSub<Chore>(fid, 'fchores', (id, d) => ({ id, title: d.title, assignees: d.assignees ?? [], rotate: d.rotate ?? 'none', startKey: d.startKey, doneLog: d.doneLog ?? {}, by: d.by, updatedAt: ms(d.updatedAt) }));
export type PantryDraft = { name: string; qty: number; unit: string; place: Place; cat: Cat; expiry?: string; low: number };
function cleanPantry(x: PantryDraft) {
  return {
    name: x.name.trim().slice(0, NAME_MAX), qty: Math.max(0, Math.min(MAX_QTY, Math.round(x.qty))), unit: x.unit.trim().slice(0, UNIT_MAX),
    place: PLACES.includes(x.place) ? x.place : 'other', cat: CATS.includes(x.cat) ? x.cat : 'other', low: Math.max(0, Math.min(999, Math.round(x.low))), ...(x.expiry ? { expiry: x.expiry } : {}),
  };
}
export const usePantry = (fid?: string) => useSub<PantryItem>(fid, 'fpantry', (id, d) => ({ id, name: d.name, qty: d.qty ?? 0, unit: d.unit ?? '', place: d.place ?? 'other', cat: catOf(d.name ?? '', d.cat), expiry: d.expiry || undefined, low: d.low ?? 0, by: d.by, updatedBy: d.updatedBy, updatedAt: ms(d.updatedAt) }));
export const useShopping = (fid?: string) => useSub<ShopItem>(fid, 'fshopping', (id, d) => ({ id, text: d.text, by: d.by, done: !!d.done, doneBy: d.doneBy, createdAt: ms(d.createdAt) }));
export const useImportantDates = (fid?: string) => useSub<ImportantDate>(fid, 'fdates', (id, d) => ({ id, title: d.title, monthDay: d.monthDay, year: d.year, kind: d.kind, by: d.by }));
export const useHouseRules = (fid?: string) => useSub<HouseRule>(fid, 'frules', (id, d) => ({ id, text: d.text, by: d.by, votes: d.votes ?? [], status: d.status, updatedAt: ms(d.updatedAt) }));
export const useFamilyThanks = (fid?: string) => useSub<FamilyThanks>(fid, 'fthanks', (id, d) => ({ id, from: d.from, to: d.to, text: d.text, createdAt: ms(d.createdAt) }));

/**
 * Suggestions: reading the whole collection would be refused (future ones are hidden), so listen to
 * delivered ones and to my own separately, and look again every minute so scheduled ones appear.
 */
export function useSuggestions(fid: string | undefined, uid: string | undefined): Suggestion[] {
  const [delivered, setDelivered] = useState<Suggestion[]>([]);
  const [mine, setMine] = useState<Suggestion[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setTick((n) => n + 1), 60_000); return () => window.clearInterval(t); }, []);
  const map = (id: string, d: DocumentData): Suggestion => ({ id, text: d.text, author: d.author, deliverAt: ms(d.deliverAt), createdAt: ms(d.createdAt) });
  useEffect(() => {
    if (!fid) { setDelivered([]); return; }
    const q = query(sub(fid, 'fsuggestions'), where('deliverAt', '<=', Timestamp.fromMillis(Date.now() - 120_000)));
    return onSnapshot(q, (s) => setDelivered(s.docs.map((d) => map(d.id, d.data()))), () => setDelivered([]));
  }, [fid, tick]);
  useEffect(() => {
    if (!fid || !uid) { setMine([]); return; }
    const q = query(sub(fid, 'fsuggestions'), where('author', '==', uid));
    return onSnapshot(q, (s) => setMine(s.docs.map((d) => map(d.id, d.data()))), () => setMine([]));
  }, [fid, uid]);
  const all = new Map<string, Suggestion>();
  for (const x of [...delivered, ...mine]) all.set(x.id, x);
  return [...all.values()].sort((a, b) => b.deliverAt - a.deliverAt);
}
