import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type ToastFn = (msg: string, undo?: () => void) => void;
const Ctx = createContext<ToastFn>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ msg: string; undo?: () => void } | null>(null);
  const timer = useRef<number>();
  const show = useCallback<ToastFn>((msg, undo) => {
    setT({ msg, undo });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setT(null), undo ? 5000 : 2600);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      {t && (
        <div role="status" className="fixed inset-x-4 bottom-[calc(84px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-[var(--bg)] shadow-lg">
          <span>{t.msg}</span>
          {t.undo && <button className="rounded-xl bg-accent px-3 py-1.5 text-on-accent" onClick={() => { t.undo!(); setT(null); }}>เลิกทำ</button>}
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
