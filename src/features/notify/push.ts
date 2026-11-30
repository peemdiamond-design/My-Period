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

/** Asks permission, registers this device and stores its token (owner-only doc). */
export async function enablePush(uid: string): Promise<'on' | 'denied'> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'denied';
  const registration = await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  await setDoc(pushRef(uid), { tokens: { [token]: { at: Date.now(), ua: navigator.userAgent.slice(0, 120) } } }, { merge: true });
  try { localStorage.setItem(TOKEN_KEY, token); } catch { /* blocked */ }
  return 'on';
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
