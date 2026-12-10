import { deleteField, doc, setDoc } from 'firebase/firestore';
import { deleteToken, getMessaging, getToken, isSupported } from 'firebase/messaging';
import { app, db } from '../../lib/firebase';

/** Public Web Push key from Firebase console; when absent the push opt-in is hidden. */
export const VAPID_KEY: string = import.meta.env.VITE_FCM_VAPID_KEY ?? '';

export type PushSupport = 'ok' | 'ios-needs-install' | 'unsupported' | 'not-configured';

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export async function pushSupport(): Promise<PushSupport> {
  if (!VAPID_KEY) return 'not-configured';
  if (isIOS() && !standalone()) return 'ios-needs-install';
  if (!('serviceWorker' in navigator) || !('Notification' in window)) return 'unsupported';
  return (await isSupported().catch(() => false)) ? 'ok' : 'unsupported';
}

const pushRef = (uid: string) => doc(db, 'users', uid, 'private', 'push');
const TOKEN_KEY = 'ff_push_token';
const SYNC_KEY = 'ff_push_sync';
const ua = () => navigator.userAgent.slice(0, 120);
const stored = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* blocked */ } };

/** Saves this device's token, replacing the one it had before so a device never holds two. */
async function saveToken(uid: string, now: number): Promise<string> {
  const registration = await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  const old = stored(TOKEN_KEY);
  await setDoc(pushRef(uid), { tokens: { ...(old && old !== token ? { [old]: deleteField() } : {}), [token]: { at: now, ua: ua() } } }, { merge: true });
  keep(TOKEN_KEY, token);
  return token;
}

/** Asks permission, registers this device and stores its token (owner-only doc). */
export async function enablePush(uid: string): Promise<'on' | 'denied'> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'denied';
  await saveToken(uid, Date.now());
  return 'on';
}

/**
 * Once a day on app open, on devices that turned notifications on: swaps in a rotated token and
 * re-adds this device if the sender pruned it as a duplicate. Silent; never asks permission.
 */
export async function syncPush(uid: string, now = Date.now()): Promise<boolean> {
  if (!VAPID_KEY || typeof Notification === 'undefined' || Notification.permission !== 'granted' || !stored(TOKEN_KEY)) return false;
  const mark = `${uid}:${new Date(now + 7 * 3600_000).toISOString().slice(0, 10)}`;
  if (stored(SYNC_KEY) === mark) return false;
  try {
    if (!('serviceWorker' in navigator) || !(await isSupported())) return false;
    await saveToken(uid, now);
    keep(SYNC_KEY, mark);
    return true;
  } catch { return false; }
}

/** Unregisters this device only. */
export async function disablePush(uid: string): Promise<void> {
  let token: string | null = null;
  try { token = localStorage.getItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); } catch { /* blocked */ }
  if (token) await setDoc(pushRef(uid), { tokens: { [token]: deleteField() } }, { merge: true });
  await deleteToken(getMessaging(app)).catch(() => undefined);
}

export function thisDeviceOn(): boolean {
  try { return typeof Notification !== 'undefined' && Notification.permission === 'granted' && !!localStorage.getItem(TOKEN_KEY); } catch { return false; }
}
