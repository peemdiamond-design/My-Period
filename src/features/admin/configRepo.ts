import { addDoc, collection, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { parseConfig, type AppConfig } from './model';

const ref = () => doc(db, 'config', 'app');

export const configRepo = {
  /** One read per app start; any failure means the default (no banner, no maintenance). */
  async fetch(): Promise<AppConfig> {
    try { return parseConfig((await getDoc(ref())).data()); } catch { return parseConfig(undefined); }
  },
  async save(c: AppConfig, by: string): Promise<void> {
    await setDoc(ref(), { ...c, updatedAt: Date.now(), updatedBy: by });
    await adminLog(by, 'config', { banner: c.banner?.text ?? null, maintenance: c.maintenance.on, minBuild: c.minBuild });
  },
};

export function adminLog(by: string, action: string, detail: Record<string, unknown> = {}) {
  return addDoc(collection(db, 'adminLog'), { by, action, detail, at: Date.now(), via: 'app' });
}
