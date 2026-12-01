/**
 * Runs support actions that admins queue in the app (adminRequests), or grants/revokes the admin claim:
 *   npx tsx scripts/admin-support.ts                 # process the queue
 *   npx tsx scripts/admin-support.ts --bootstrap      # grant the claim to every email in ADMIN_EMAILS (repo secret)
 * The repo is public, so nothing identifying (emails, uids, counts) is ever printed to the Actions log.
 * Never reads couples' content: only account and pairing metadata.
 */
import { FieldValue } from 'firebase-admin/firestore';
import { RESULT_TTL_MS, validateRequest, type AdminRequest } from '../src/features/admin/model';
import { init, log } from './adminShared';

const { db, auth } = init();
type Result = Record<string, unknown>;

async function uidOf(email: string) { return (await auth.getUserByEmail(email.trim())).uid; }

async function setAdmin(email: string, on: boolean): Promise<Result> {
  const u = await auth.getUserByEmail(email.trim());
  const claims: Record<string, unknown> = { ...(u.customClaims ?? {}) };
  if (on) claims.admin = true; else delete claims.admin;
  await auth.setCustomUserClaims(u.uid, claims);
  return { uid: u.uid, admin: on };
}

async function lookup(email: string): Promise<Result> {
  const u = await auth.getUserByEmail(email.trim());
  const [profile, push, couples] = await Promise.all([
    db.doc(`users/${u.uid}`).get(),
    db.doc(`users/${u.uid}/private/push`).get(),
    db.collection('couples').where('members', 'array-contains', u.uid).get(),
  ]);
  const p = profile.data() ?? {};
  return {
    uid: u.uid, disabled: u.disabled, admin: u.customClaims?.admin === true,
    created: u.metadata.creationTime, lastSignIn: u.metadata.lastSignInTime,
    lastSeenDay: p.lastSeenDay ?? null, appBuild: p.appBuild ?? null,
    coupleId: p.coupleId ?? null, pendingInvite: p.pendingInvite ?? null,
    couples: couples.docs.map((c) => `${c.id}:${c.data().status}`).join(', ') || '—',
    pushDevices: Object.keys(push.data()?.tokens ?? {}).length,
  };
}

async function unpair(coupleId: string): Promise<Result> {
  const ref = db.doc(`couples/${coupleId.trim()}`);
  const c = (await ref.get()).data();
  if (!c) throw new Error('ไม่พบคู่นี้');
  const b = db.batch();
  b.update(ref, { status: 'ended', endedBy: 'admin', endedAt: FieldValue.serverTimestamp() });
  for (const m of c.members as string[]) {
    b.delete(db.doc(`couples/${ref.id}/cycleShare/${m}`));
    const u = await db.doc(`users/${m}`).get();
    if (u.data()?.coupleId === ref.id) b.update(u.ref, { coupleId: null });
  }
  await b.commit();
  return { coupleId: ref.id, was: c.status, now: 'ended' };
}

async function clearInvite(email: string): Promise<Result> {
  const uid = await uidOf(email);
  const code = (await db.doc(`users/${uid}`).get()).data()?.pendingInvite as string | undefined;
  if (code) await db.doc(`invites/${code}`).delete();
  await db.doc(`users/${uid}`).set({ pendingInvite: FieldValue.delete() }, { merge: true });
  return { uid, cleared: code ?? null };
}

async function setDisabled(email: string, disabled: boolean): Promise<Result> {
  const uid = await uidOf(email);
  await auth.updateUser(uid, { disabled });
  if (disabled) await auth.revokeRefreshTokens(uid);
  return { uid, disabled };
}

/** PDPA erase: their own docs in shared couples, their invite, everything under users/{uid}, then the account. */
async function deleteUser(email: string): Promise<Result> {
  const uid = await uidOf(email);
  const couples = await db.collection('couples').where('members', 'array-contains', uid).get();
  let busy = 0;
  for (const c of couples.docs) {
    const mine = await c.ref.collection('busy').where('owner', '==', uid).get();
    busy += mine.size;
    const b = db.batch();
    mine.docs.forEach((d) => b.delete(d.ref));
    b.delete(c.ref.collection('cycleShare').doc(uid));
    if (c.data().status === 'active') b.update(c.ref, { status: 'ended', endedBy: 'admin', endedAt: FieldValue.serverTimestamp() });
    await b.commit();
  }
  const code = (await db.doc(`users/${uid}`).get()).data()?.pendingInvite as string | undefined;
  if (code) await db.doc(`invites/${code}`).delete();
  await db.recursiveDelete(db.doc(`users/${uid}`));
  await auth.deleteUser(uid);
  return { uid, couplesEnded: couples.size, busyDeleted: busy, account: 'deleted' };
}

async function run(r: AdminRequest): Promise<Result> {
  switch (r.action) {
    case 'lookup': return lookup(r.target);
    case 'unpair': return unpair(r.target);
    case 'clearInvite': return clearInvite(r.target);
    case 'disable': return setDisabled(r.target, true);
    case 'enable': return setDisabled(r.target, false);
    case 'deleteUser': return deleteUser(r.target);
    case 'grantAdmin': return setAdmin(r.target, true);
    case 'revokeAdmin': return setAdmin(r.target, false);
  }
}

async function processQueue() {
  const now = Date.now();
  const queued = await db.collection('adminRequests').where('status', '==', 'queued').get();
  for (const d of queued.docs) {
    const r = d.data() as AdminRequest;
    const done = (status: AdminRequest['status'], result: Result) => d.ref.update({ status, result, doneAt: Date.now() });
    const invalid = validateRequest(r);
    if (invalid) { await done('refused', { error: invalid }); continue; }
    // The author must still be an admin when the job runs.
    const author = await auth.getUser(r.by).catch(() => null);
    if (author?.customClaims?.admin !== true) {
      await done('refused', { error: 'ผู้สั่งไม่ใช่แอดมินแล้ว' });
      await log(r.by, `refused:${r.action}`, { request: d.id });
      continue;
    }
    try {
      const result = await run(r);
      await done('done', result);
      await log(r.by, r.action, { request: d.id, uid: result.uid ?? null, coupleId: result.coupleId ?? null });
    } catch (e) {
      const msg = (e as { code?: string; message?: string }).code === 'auth/user-not-found' ? 'ไม่พบผู้ใช้อีเมลนี้' : String((e as Error).message ?? e).slice(0, 200);
      await done('failed', { error: msg });
      await log(r.by, `failed:${r.action}`, { request: d.id });
    }
  }
  // Results can hold emails: keep them a week at most.
  const old = await db.collection('adminRequests').where('createdAt', '<', now - RESULT_TTL_MS).get();
  if (!old.empty) { const b = db.batch(); old.docs.forEach((d) => b.delete(d.ref)); await b.commit(); }
  await db.doc('admin/health').set({ supportLastRun: now }, { merge: true });
  console.log('queue processed');
}

async function main() {
  if (process.argv.includes('--bootstrap')) {
    const emails = (process.env.ADMIN_EMAILS ?? '').split(/[\s,]+/).filter(Boolean);
    if (!emails.length) throw new Error('ADMIN_EMAILS secret is empty');
    let ok = 0;
    for (const e of emails) {
      try { const r = await setAdmin(e, true); await log(`github:${process.env.GITHUB_ACTOR ?? 'cli'}`, 'grantAdmin', { uid: r.uid }); ok++; }
      catch { /* unknown email: they must sign in to FanFlow once first */ }
    }
    console.log(`bootstrap: ${ok}/${emails.length} granted`);
    return;
  }
  await processQueue();
}

// Errors can carry emails: print only their code.
main().then(() => process.exit(0)).catch((e) => { console.error('failed:', (e as { code?: string }).code ?? (e as Error).name); process.exit(1); });
