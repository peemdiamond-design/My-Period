import { useEffect, useState, type ReactNode } from 'react';
import { Megaphone, Wrench } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { configRepo } from './configRepo';
import { bannerActive, needsReload, parseConfig, type AppConfig } from './model';
import { useIsAdmin } from './useIsAdmin';
import { cx } from '../../ui/primitives';

const RELOAD_KEY = 'ff_reload_for';

async function reloadOnce(minBuild: number) {
  try { if (sessionStorage.getItem(RELOAD_KEY) === String(minBuild)) return; sessionStorage.setItem(RELOAD_KEY, String(minBuild)); } catch { return; }
  try { await (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* no SW */ }
  location.reload();
}

/** Banner, maintenance screen and forced reload from config/app. Admins always get through maintenance. */
export function AppStatus({ children, load = configRepo.fetch }: { children: ReactNode; load?: () => Promise<AppConfig> }) {
  const { user } = useAuth();
  const admin = useIsAdmin(user);
  const [cfg, setCfg] = useState<AppConfig>(() => parseConfig(undefined));
  useEffect(() => { let live = true; load().then((c) => { if (live) setCfg(c); }); return () => { live = false; }; }, [load]);
  useEffect(() => { if (needsReload(cfg.minBuild, __APP_BUILD__)) void reloadOnce(cfg.minBuild); }, [cfg.minBuild]);

  if (cfg.maintenance.on && !admin) {
    return (
      <main className="grid min-h-dvh place-items-center px-6 text-center">
        <div className="grid max-w-sm gap-3">
          <Wrench size={40} className="mx-auto text-accent" aria-hidden />
          <h1 className="text-xl font-bold">ปิดปรับปรุงชั่วคราว</h1>
          <p className="text-muted">{cfg.maintenance.message || 'เดี๋ยวกลับมานะ ข้อมูลทั้งหมดยังอยู่ครบ'}</p>
        </div>
      </main>
    );
  }
  return (
    <>
      {bannerActive(cfg, Date.now()) && (
        <div role="status" className={cx('sticky top-0 z-50 flex items-center gap-2 px-4 py-2 text-sm font-semibold', cfg.banner!.tone === 'warn' ? 'bg-warn-bg text-warn' : 'bg-pill-bg text-pill-ink')}>
          <Megaphone size={16} aria-hidden className="shrink-0" />
          <span className="mx-auto max-w-lg flex-1">{cfg.banner!.text}</span>
        </div>
      )}
      {cfg.maintenance.on && admin && <div className="bg-warn-bg px-4 py-1 text-center text-xs font-bold text-warn">โหมดปิดปรับปรุงเปิดอยู่ (คุณเห็นเพราะเป็นแอดมิน)</div>}
      {children}
    </>
  );
}
