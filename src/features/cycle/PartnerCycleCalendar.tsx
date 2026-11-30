import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDaysKey, keyOf, THAI_MONTHS, THAI_WEEKDAYS_SHORT, today } from '../../lib/dates';
import { Card, cx } from '../../ui/primitives';
import type { ShareSummary } from './shareSummary';

/**
 * Read-only month view of what the partner chose to share (level "calendar"):
 * logged period days, predicted periods and fertile windows. Nothing else exists in the summary.
 */
export function PartnerCycleCalendar({ summary: s }: { summary: ShareSummary }) {
  const [view, setView] = useState(() => { const t = today(); return new Date(t.getFullYear(), t.getMonth(), 1); });
  const sets = useMemo(() => {
    const period = new Set(s.periodDays ?? []);
    const predicted = new Set<string>();
    for (const st of s.nextStarts) for (let i = 0; i < Math.max(1, s.avgPeriod); i++) { const k = addDaysKey(st, i); if (!period.has(k)) predicted.add(k); }
    const fertile = new Set<string>(), ovulation = new Set<string>();
    for (const f of s.fertile) { for (let k = f.start; k <= f.end; k = addDaysKey(k, 1)) fertile.add(k); ovulation.add(f.ovulation); }
    return { period, predicted, fertile, ovulation };
  }, [s]);
  if (!s.periodDays) return null;

  const y = view.getFullYear(), m = view.getMonth();
  const first = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate();
  const tk = keyOf(today());

  return (
    <Card className="grid gap-3">
      <div className="flex items-center justify-between">
        <button aria-label="เดือนก่อน" className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-pill-bg" onClick={() => setView(new Date(y, m - 1, 1))}><ChevronLeft size={20} /></button>
        <span className="font-bold">{THAI_MONTHS[m]} {y + 543}</span>
        <button aria-label="เดือนถัดไป" className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-pill-bg" onClick={() => setView(new Date(y, m + 1, 1))}><ChevronRight size={20} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">{THAI_WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`ปฏิทินรอบเดือนของ ${s.name}`}>
        {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: dim }, (_, i) => {
          const key = keyOf(new Date(y, m, i + 1));
          const isP = sets.period.has(key), isPred = !isP && sets.predicted.has(key);
          const isF = sets.fertile.has(key), isO = sets.ovulation.has(key), isToday = key === tk;
          const label = [key, isP && 'ประจำเดือน', isPred && 'คาดว่ามา', isO ? 'วันตกไข่' : isF && 'เจริญพันธุ์', isToday && 'วันนี้'].filter(Boolean).join(', ');
          return (
            <div key={key} role="gridcell" aria-label={label} aria-current={isToday ? 'date' : undefined}
              className={cx('relative grid aspect-square place-items-center rounded-xl text-sm',
                isP ? 'bg-accent font-bold text-on-accent' : isPred ? 'border-2 border-dashed border-accent text-accent' : isF ? 'bg-ok-bg text-ok' : '',
                isToday && 'font-bold ring-2 ring-ink ring-offset-1 ring-offset-[var(--card)]')}>
              {i + 1}
              {isO && <span className="absolute right-1 top-1 h-2 w-2 rounded-full border-2 border-ok" />}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-accent" />ประจำเดือน</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded border-2 border-dashed border-accent" />คาดการณ์</span>
        {s.fertile.length > 0 && <span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-ok-bg" />เจริญพันธุ์</span>}
      </div>
    </Card>
  );
}
