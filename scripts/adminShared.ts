/**
 * Shared setup for the admin GitHub Actions jobs (admin-stats, admin-support).
 * Keyless: GitHub OIDC → Workload Identity Federation → firebase-adminsdk SA (see the workflows). Never logs emails.
 */
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

export const PROJECT_ID = 'my-period-d2e81';
export const REPO = process.env.GITHUB_REPOSITORY ?? 'peemdiamond-design/My-Period';

export function init() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw && !process.env.GOOGLE_APPLICATION_CREDENTIALS) { console.log('No Google credentials; skipping.'); process.exit(0); }
  if (!getApps().length) initializeApp({ credential: raw ? cert(JSON.parse(raw)) : applicationDefault(), projectId: PROJECT_ID });
  return { db: getFirestore(), auth: getAuth(), messaging: getMessaging() };
}

/** Append-only audit entry written by a job (the client can't fake `via: 'job'`; rules forbid it only for non-admins, the job bypasses rules). */
export async function log(by: string, action: string, detail: Record<string, unknown> = {}) {
  const { db } = init();
  await db.collection('adminLog').add({ by, action, detail, at: Date.now(), via: 'job', run: process.env.GITHUB_RUN_ID ?? null });
}

/** uids holding the admin claim. Auth listing costs no Firestore reads. */
export async function adminUids(): Promise<string[]> {
  const { auth } = init();
  const out: string[] = [];
  let page: string | undefined;
  do {
    const r = await auth.listUsers(1000, page);
    r.users.forEach((u) => { if (u.customClaims?.admin === true) out.push(u.uid); });
    page = r.pageToken;
  } while (page);
  return out;
}
