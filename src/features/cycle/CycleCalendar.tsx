import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { keyOf, parseKey, THAI_MONTHS, THAI_WEEKDAYS_SHORT, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { Card, Chip, cx } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { useCycle } from './CycleProvider';
import { cycleRepo } from './cycleRepo';
import { PROTECTION_TH } from './model';

/** The period month calendar, shared by Home and the Cycle page. Tapping a day calls onPick. */
export function CycleCalendar({ onPick, tools = true }: { onPick: (key: string) => void; tools?: boolean }) {
  const { user } = useAuth();
  const { entries, model, migrationBlocked } = useCycle();
  const toast = useToast();
  const [view, setView] = useState(() => { const t = today(); return new Date(t.getFullYear(), t.getMonth(), 1); });
  const [range, setRange] = useState<{ on: boolean; start: string | null }>({ on: false, start: null });
  const [loveOnly, setLoveOnly] = useState(false);

  const y = view.getFullYear(), m = view.getMonth();
  const first = new Date(y, m, 1).getDay();
  const dim = new Date(y, m + 1, 0).getDate();
  const tk = keyOf(today());

  async function tapDay(key: string) {
    if (migrationBlocked) return;
    if (!range.on) return onPick(key);
    if (!range.start) return setRange({ on: true, start: key });
    const snapshot = { ...entries };
    const n = await cycleRepo.setRange(user!.uid, range.start, key, entries);
    setRange({ on: false, start: null });
    toast(`บันทึกประจำเดือน ${n} วัน`, () => cycleRepo.replaceEntries(user!.uid, snapshot));
  }

  return (
    <Card className="grid gap-3">
      <div className="flex items-center justify-between">
        <button aria-label="เดือนก่อน" className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-pill-bg" onClick={() => setView(new Date(y, m - 1, 1))}><ChevronLeft size={20} /></button>
        <button className="font-bold" onClick={() => { const t = today(); setView(new Date(t.getFullYear(), t.getMonth(), 1)); }}>{THAI_MONTHS[m]} {y + 543}</button>
        <button aria-label="เดือนถัดไป" className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-pill-bg" onClick={() => setView(new Date(y, m + 1, 1))}><ChevronRight size={20} /></button>
      </div>
      {tools && (
        <div className="flex gap-2">
          <Chip selected={range.on} onClick={() => setRange({ on: !range.on, start: null })}>บันทึกเป็นช่วง</Chip>
          <Chip selected={loveOnly} onClick={() => setLoveOnly(!loveOnly)}>🤎 เฉพาะวันที่มี</Chip>
        </div>
      )}
      {range.on && <p className="rounded-xl bg-pill-bg p-2 text-sm text-pill-ink">{range.start ? `เริ่ม ${parseKey(range.start).getDate()} — แตะวันสุดท้าย` : 'แตะวันแรกของประจำเดือน'}</p>}
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">{THAI_WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-1" role="grid" aria-label="ปฏิทินรอบเดือน">
        {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: dim }, (_, i) => {
          const key = keyOf(new Date(y, m, i + 1));
          const e = entries[key];
          const isP = !!e?.isPeriod, isPred = !isP && model.predicted.has(key);
          const isF = model.fertile.has(key), isO = model.ovulation.has(key);
          const hasNote = !!(e && ((e.note || '').trim() || e.moods?.length || e.symptoms?.length));
          const isS = !!e?.isSex, isToday = key === tk;
          const label = [key, isP && 'ประจำเดือน', isS && `มีเพศสัมพันธ์${e?.sexProtection ? ` (${PROTECTION_TH[e.sexProtection]})` : ''}`, isToday && 'วันนี้'].filter(Boolean).join(', ');
          return (
            <button key={key} onClick={() => tapDay(key)} aria-label={label} aria-current={isToday ? 'date' : undefined}
              className={cx('relative grid aspect-square place-items-center rounded-xl text-sm transition',
                isP ? 'bg-accent font-bold text-on-accent' : isPred ? 'border-2 border-dashed border-accent text-accent' : isF ? 'bg-ok-bg text-ok' : 'bg-transparent',
                isToday && 'font-bold ring-2 ring-ink ring-offset-1 ring-offset-[var(--card)]', range.start === key && 'ring-2 ring-accent',
                loveOnly && !isS && 'opacity-30')}>
              {i + 1}
              {isS && <span aria-hidden className="absolute left-0.5 top-0 text-[10px] leading-none">🤎</span>}
              {isO && <span className="absolute right-1 top-1 h-2 w-2 rounded-full border-2 border-ok" />}
              {hasNote && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-current opacity-70" />}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-accent" />ประจำเดือน</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded border-2 border-dashed border-accent" />คาดการณ์</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-ok-bg" />เจริญพันธุ์</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full border-2 border-ok" />วันตกไข่</span>
        <span className="flex items-center gap-1"><span aria-hidden className="text-[11px]">🤎</span>มีเพศสัมพันธ์</span>
      </div>
    </Card>
  );
}
