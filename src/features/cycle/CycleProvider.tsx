import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { computeModel, type CycleModel, type Entries } from './model';
import { cycleRepo, DEFAULT_CYCLE_SETTINGS, type CycleSettings } from './cycleRepo';

type CycleCtx = {
  entries: Entries;
  settings: CycleSettings;
  model: CycleModel;
  ready: boolean;
  migrated: number;
  /** True while legacy data could not be checked yet; editing is blocked so nothing new is written on top. */
  migrationBlocked: boolean;
  retryMigration: () => void;
};
const Ctx = createContext<CycleCtx | null>(null);

export function CycleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<Entries>({});
  const [settings, setSettings] = useState<CycleSettings>(DEFAULT_CYCLE_SETTINGS);
  const [ready, setReady] = useState(false);
  const [migrated, setMigrated] = useState(0);
  const [migrationBlocked, setBlocked] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user) return;
    return cycleRepo.watch(user.uid, (c) => { setEntries(c.entries); setSettings(c.settings); setReady(true); });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setBlocked(true);
    cycleRepo.migrateIfNeeded(user.uid)
      .then((n) => { if (!cancelled) { setMigrated(n); setBlocked(false); } })
      .catch((e) => console.warn('cycle migration failed', e));
    return () => { cancelled = true; };
  }, [user, attempt]);

  useEffect(() => {
    if (!migrationBlocked) return;
    const on = () => setAttempt((n) => n + 1);
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [migrationBlocked]);

  const retryMigration = useCallback(() => setAttempt((n) => n + 1), []);
  const model = useMemo(() => computeModel(entries, today(), settings), [entries, settings]);
  const value = useMemo(() => ({ entries, settings, model, ready, migrated, migrationBlocked, retryMigration }),
    [entries, settings, model, ready, migrated, migrationBlocked, retryMigration]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCycle(): CycleCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCycle outside CycleProvider');
  return v;
}
