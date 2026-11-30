import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { computeModel, type CycleModel, type Entries } from './model';
import { cycleRepo, DEFAULT_CYCLE_SETTINGS, type CycleSettings } from './cycleRepo';

type CycleCtx = { entries: Entries; settings: CycleSettings; model: CycleModel; ready: boolean; migrated: number };
const Ctx = createContext<CycleCtx | null>(null);

export function CycleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<Entries>({});
  const [settings, setSettings] = useState<CycleSettings>(DEFAULT_CYCLE_SETTINGS);
  const [ready, setReady] = useState(false);
  const [migrated, setMigrated] = useState(0);

  useEffect(() => {
    if (!user) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    cycleRepo.migrateIfNeeded(user.uid)
      .then((n) => { if (!cancelled) setMigrated(n); })
      .catch((e) => console.warn('cycle migration failed', e))
      .finally(() => {
        if (cancelled) return;
        unsub = cycleRepo.watch(user.uid, (c) => { setEntries(c.entries); setSettings(c.settings); setReady(true); });
      });
    return () => { cancelled = true; unsub?.(); };
  }, [user]);

  const model = useMemo(() => computeModel(entries, today(), settings), [entries, settings]);
  const value = useMemo(() => ({ entries, settings, model, ready, migrated }), [entries, settings, model, ready, migrated]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCycle(): CycleCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCycle outside CycleProvider');
  return v;
}
