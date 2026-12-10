import { useEffect, useId, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { ChevronRight, X, type LucideIcon } from 'lucide-react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('glass rounded-card border border-line bg-card p-4 shadow-card', className)} {...p} />;
}

export function HeroCard({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('rounded-[22px] bg-hero p-4 text-hero-ink shadow-card', className)} {...p} />;
}

type Tone = 'accent' | 'ok' | 'warn' | 'muted' | 'danger';
const toneCls: Record<Tone, string> = {
  accent: 'bg-pill-bg text-pill-ink',
  ok: 'bg-ok-bg text-ok',
  warn: 'bg-warn-bg text-warn',
  muted: 'bg-line text-muted',
  danger: 'bg-danger-bg text-danger',
};
export function Pill({ tone = 'accent', className, ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', toneCls[tone], className)} {...p} />;
}

type BtnVariant = 'primary' | 'ghost' | 'danger';
export function Button({ variant = 'primary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  return (
    <button
      className={cx(
        'tap inline-flex min-h-[44px] select-none items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold disabled:opacity-50 disabled:active:scale-100',
        variant === 'primary' && 'bg-accent text-on-accent shadow-card',
        variant === 'ghost' && 'border border-line bg-card text-ink',
        variant === 'danger' && 'border border-[color-mix(in_srgb,var(--danger)_45%,transparent)] bg-danger-bg text-danger',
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
      className={cx('tap min-h-[44px] rounded-xl border px-3 text-sm', selected ? 'border-accent bg-pill-bg font-bold text-pill-ink' : 'border-line bg-card text-ink', className)}
      {...p}
    />
  );
}

export function Field({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm">
      <span className="font-semibold">{label}</span>
      {children}
      {error ? <span role="alert" className="text-xs font-semibold text-danger">{error}</span> : hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls = 'min-h-[48px] w-full rounded-xl border border-line bg-card px-3.5 text-base text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_18%,transparent)] focus:outline-none';

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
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
      aria-labelledby={titleId}
      className="sheet m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-[28px] border border-line bg-[var(--bg)] p-0 text-ink shadow-lift sm:m-auto sm:max-w-md sm:rounded-[28px]"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[color-mix(in_srgb,var(--muted)_35%,transparent)] sm:hidden" />
        <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-3 sm:pt-5">
          <h3 id={titleId} className="text-lg font-bold leading-snug">{title}</h3>
          <button type="button" aria-label="ปิด" onClick={onClose} className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-card"><X size={18} aria-hidden /></button>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 overflow-y-auto overflow-x-hidden px-5 pb-4">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">{footer}</div>}
      </div>
    </dialog>
  );
}

export function EmptyState({ title, body, action, icon: Icon }: { title: string; body?: string; action?: ReactNode; icon?: LucideIcon }) {
  return (
    <Card className="grid justify-items-center gap-2 py-8 text-center">
      {Icon && <span aria-hidden className="mb-1 grid h-12 w-12 place-items-center rounded-2xl bg-pill-bg text-pill-ink"><Icon size={24} /></span>}
      <p className="font-bold">{title}</p>
      {body && <p className="max-w-[28ch] text-sm text-muted">{body}</p>}
      {action}
    </Card>
  );
}

export function PageHeader({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-bold leading-tight tracking-[-.01em]">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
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
      <span className="flex items-center gap-1.5 text-sm text-muted">{detail}<ChevronRight size={18} aria-hidden className="shrink-0 opacity-70" /></span>
    </span>
  );
}

/** Placeholder blocks while data loads, so the layout doesn't jump when it arrives. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('skeleton', className)} />;
}

/** Loading state for a whole page: a header and a few cards in the shape of what's coming. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="กำลังโหลด" className="grid gap-4">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-36 w-full rounded-[22px]" />
      <Skeleton className="h-20 w-full rounded-card" />
      <Skeleton className="h-20 w-full rounded-card" />
    </div>
  );
}
