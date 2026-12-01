import type { ReactNode } from 'react';
import { Card, cx } from '../../ui/primitives';

export const fmt = (n: number | undefined) => (n ?? 0).toLocaleString('th-TH');
export const when = (ms: number | null | undefined) =>
  ms ? new Date(ms).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: 'warn' }) {
  return (
    <Card className={cx('grid gap-0.5 p-3', tone === 'warn' && 'border-warn')}>
      <span className="text-xs text-muted">{label}</span>
      <span className={cx('text-2xl font-bold tabular-nums', tone === 'warn' && 'text-warn')}>{value}</span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </Card>
  );
}

/** Tiny trend line; no axes, just the shape. */
export function Spark({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return <p className="text-xs text-muted">ยังมีข้อมูลไม่พอ</p>;
  const max = Math.max(...values, 1), w = 300, h = 48;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - (v / max) * (h - 4) - 2}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-full" role="img" aria-label={label}>
      <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
