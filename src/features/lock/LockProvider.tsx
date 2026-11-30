import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Delete, Fingerprint } from 'lucide-react';
import { Logo } from '../../ui/Logo';
import { cx } from '../../ui/primitives';
import { useAuth } from '../auth/AuthProvider';
import { lockedFor, readLock, readLockout, registerFailure, unb64, verifyPin, writeLock, writeLockout } from './pin';

type LockCtx = { refresh: () => void };
const Ctx = createContext<LockCtx>({ refresh: () => {} });
export const useLock = () => useContext(Ctx);

export const bioAvailable = async () => {
  try { return !!(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())); } catch { return false; }
};

export function LockProvider({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(() => !!readLock());
  const hiddenAt = useRef(0);
  const refresh = useCallback(() => { if (!readLock()) setLocked(false); }, []);

  useEffect(() => {
    const on = () => {
      const cfg = readLock();
      if (document.hidden) { hiddenAt.current = Date.now(); return; }
      if (cfg && Date.now() - hiddenAt.current >= cfg.after * 1000 && hiddenAt.current) setLocked(true);
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  return <Ctx.Provider value={{ refresh }}>{locked ? <LockScreen onUnlock={() => setLocked(false)} /> : children}</Ctx.Provider>;
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { profile, signOut } = useAuth();
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('ใส่ PIN 4 หลัก');
  const [shake, setShake] = useState(false);
  const cfg = readLock();

  const bio = useCallback(async () => {
    if (!cfg?.bioId) return;
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64(cfg.bioId) }], userVerification: 'required', timeout: 60000 } });
      onUnlock();
    } catch { setMsg('ใช้ PIN แทน'); }
  }, [cfg?.bioId, onUnlock]);

  useEffect(() => { if (cfg?.bioId) { const t = setTimeout(bio, 300); return () => clearTimeout(t); } }, [bio, cfg?.bioId]);

  const press = useCallback(async (k: string) => {
    if (k === 'del') return setPin((p) => p.slice(0, -1));
    if (pin.length >= 4) return;
    const next = pin + k;
    setPin(next);
    if (next.length < 4 || !cfg) return;
    const wait = lockedFor(readLockout(), Date.now());
    if (wait > 0) { setMsg(`ลองใหม่ใน ${Math.ceil(wait / 1000)} วินาที`); setPin(''); return; }
    if (await verifyPin(next, cfg)) { writeLockout(null); onUnlock(); return; }
    const s = registerFailure(readLockout(), Date.now());
    writeLockout(s);
    setShake(true); setTimeout(() => setShake(false), 360); navigator.vibrate?.(120);
    const w = lockedFor(s, Date.now());
    setMsg(w > 0 ? `ผิดหลายครั้ง รอ ${Math.ceil(w / 1000)} วินาที` : `PIN ไม่ถูกต้อง เหลือ ${5 - s.fails} ครั้ง`);
    setTimeout(() => setPin(''), 200);
  }, [pin, cfg, onUnlock]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [press]);

  return (
    <div className="mx-auto grid min-h-dvh max-w-sm content-center justify-items-center gap-5 px-6">
      <Logo size={64} />
      <h1 className="text-xl font-bold">สวัสดี {profile?.nickname ?? ''}</h1>
      <p className="text-sm text-muted" aria-live="assertive">{msg}</p>
      <div className={cx('flex gap-4', shake && 'animate-[shake_.36s]')} aria-hidden>
        {[0, 1, 2, 3].map((i) => <span key={i} className={cx('h-4 w-4 rounded-full border-2 border-accent', i < pin.length && 'bg-accent')} />)}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => <Key key={k} onClick={() => press(k)}>{k}</Key>)}
        <Key onClick={bio} disabled={!cfg?.bioId} label="ปลดล็อกด้วย Face ID หรือลายนิ้วมือ"><Fingerprint size={24} /></Key>
        <Key onClick={() => press('0')}>0</Key>
        <Key onClick={() => press('del')} label="ลบ"><Delete size={22} /></Key>
      </div>
      <button className="min-h-[44px] text-sm font-semibold text-muted underline" onClick={async () => {
        if (!confirm('ลืม PIN? ระบบจะออกจากระบบและลบ PIN ในเครื่องนี้ ข้อมูลบนคลาวด์ยังอยู่ครบ')) return;
        writeLock(null); await signOut(); onUnlock();
      }}>ลืม PIN?</button>
      <style>{'@keyframes shake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}'}</style>
    </div>
  );
}

function Key({ children, onClick, disabled, label }: { children: ReactNode; onClick: () => void; disabled?: boolean; label?: string }) {
  return (
    <button aria-label={label} disabled={disabled} onClick={onClick}
      className="grid h-16 w-[76px] place-items-center rounded-2xl border border-line bg-card text-2xl font-bold shadow-card transition active:scale-95 disabled:invisible">
      {children}
    </button>
  );
}
