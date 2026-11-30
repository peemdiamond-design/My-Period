import { useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { X } from 'lucide-react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('glass rounded-card border border-line bg-card p-4 shadow-card', className)} {...p} />;
}

export function HeroCard({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('rounded-[22px] bg-hero p-4 text-hero-ink', className)} {...p} />;
}

type Tone = 'accent' | 'ok' | 'warn' | 'muted';
const toneCls: Record<Tone, string> = {
  accent: 'bg-pill-bg text-pill-ink',
  ok: 'bg-ok-bg text-ok',
  warn: 'bg-warn-bg text-warn',
  muted: 'bg-line text-muted',
};
export function Pill({ tone = 'accent', className, ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', toneCls[tone], className)} {...p} />;
}

type BtnVariant = 'primary' | 'ghost' | 'danger';
export function Button({ variant = 'primary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  return (
    <button
      className={cx(
        'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition active:scale-[.98] disabled:opacity-50',
        variant === 'primary' && 'bg-accent text-on-accent',
        variant === 'ghost' && 'border border-line bg-card text-ink',
        variant === 'danger' && 'border border-red-400 text-red-500',
        className,
      )}
      {...p}
    />
  );
}

export function Chip({ selected, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx('min-h-[36px] rounded-xl border px-3 text-sm transition', selected ? 'border-accent font-bold text-accent' : 'border-line bg-card text-ink', className)}
      {...p}
    />
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="grid min-w-0 gap-1 text-sm">
      <span className="font-semibold">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls = 'min-h-[44px] w-full rounded-xl border border-line bg-card px-3 text-base text-ink placeholder:text-muted';

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-[28px] border border-line bg-[var(--bg)] p-0 text-ink backdrop:bg-black/50 sm:m-auto sm:max-w-md sm:rounded-[28px]"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-5">
          <h3 className="text-lg font-bold">{title}</h3>
          <button aria-label="ปิด" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full border border-line"><X size={18} /></button>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 overflow-y-auto overflow-x-hidden px-5 pb-4">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">{footer}</div>}
      </div>
    </dialog>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <Card className="grid justify-items-center gap-2 py-8 text-center">
      <p className="font-bold">{title}</p>
      {body && <p className="text-sm text-muted">{body}</p>}
      {action}
    </Card>
  );
}

export function PageHeader({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** A titled group on a page: small muted heading, optional action on the right. */
export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cx('grid grid-cols-[minmax(0,1fr)] gap-2', className)}>
      <div className="flex min-h-[28px] items-center justify-between px-1">
        <h2 className="text-sm font-bold text-muted">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A tappable list row: label, optional detail, chevron. */
export function RowLink({ children, detail, tone }: { children: ReactNode; detail?: ReactNode; tone?: 'accent' }) {
  return (
    <span className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-3">
      <span className={cx('text-sm font-semibold', tone === 'accent' && 'text-accent')}>{children}</span>
      <span className="flex items-center gap-2 text-sm text-muted">{detail}<span aria-hidden>›</span></span>
    </span>
  );
}
