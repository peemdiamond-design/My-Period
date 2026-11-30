import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { addDaysKey, fromMinutes, keyOf, parseKey, shortThai, startOfWeekKey, THAI_MONTHS_SHORT, THAI_WEEKDAYS_SHORT, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { DEFAULT_WAKE } from '../auth/profile';
import { useCouple } from '../couple/CoupleProvider';
import { Button, Card, cx, EmptyState, PageHeader, Pill } from '../../ui/primitives';
import { useBusy } from './busyRepo';
import { BusyForm, type BusyFormTarget } from './BusyForm';
import { bestSlot, commonFree } from './freeTime';
import { displayTitle, type Occurrence } from './recurrence';
import { useOccurrences } from './useOccurrences';

const DAY_START = 8 * 60, DAY_END = 24 * 60, SPAN = DAY_END - DAY_START, HEIGHT = 360;
const y = (m: number) => ((Math.min(Math.max(m, DAY_START), DAY_END) - DAY_START) / SPAN) * HEIGHT;
export const slotText = (date: string, s: number, e: number) => `${shortThai(date)} · ${fromMinutes(s)}–${fromMinutes(e)}`;

export function CalendarPage() {
  const { user, profile } = useAuth();
  const { couple, partnerId, partnerName } = useCouple();
  const items = useBusy();
  const [weekStart, setWeekStart] = useState(() => startOfWeekKey(keyOf(today())));
  const [form, setForm] = useState<BusyFormTarget>(null);
  const weekEnd = addDaysKey(weekStart, 6);
  const occ = useOccurrences(weekStart, weekEnd);
  const wake = profile?.wakeWindow ?? DEFAULT_WAKE;
  const tk = keyOf(today());
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysKey(weekStart, i)), [weekStart]);

  if (!couple || !user || !partnerId) {
    return (
      <>
        <PageHeader title="ปฏิทินของเรา" />
        <EmptyState title="จับคู่กับแฟนก่อน" body="ปฏิทินร่วมจะหาเวลาที่ว่างตรงกันให้อัตโนมัติ" action={<Link to="/pair"><Button>จับคู่กับแฟน</Button></Link>} />
      </>
    );
  }
  const members: [string, string] = [user.uid, partnerId];
  const best = bestSlot(occ, members, weekStart < tk ? tk : weekStart, weekEnd, wake);
  const ws = parseKey(weekStart), we = parseKey(weekEnd);

  function openOcc(o: Occurrence) {
    if (o.owner !== user!.uid) return;
    const it = items.find((i) => i.id === o.itemId);
    if (it) setForm({ mode: 'edit', item: it, date: o.date });
  }

  return (
    <>
      <PageHeader
        title="ปฏิทินของเรา"
        sub={`${ws.getDate()} ${THAI_MONTHS_SHORT[ws.getMonth()]} – ${we.getDate()} ${THAI_MONTHS_SHORT[we.getMonth()]}`}
        right={<Button className="min-h-[40px] px-3" onClick={() => setForm({ mode: 'new', date: weekStart <= tk && tk <= weekEnd ? tk : weekStart })}><Plus size={16} /> ตารางของฉัน</Button>}
      />
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-me" />{profile?.nickname ?? 'ฉัน'} ไม่ว่าง</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-her" />{partnerName} ไม่ว่าง</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded border-[1.5px] border-dashed border-both" />ว่างตรงกัน</span>
      </div>
      <Card className="p-3">
        <div className="mb-2 flex items-center justify-between">
          <button aria-label="สัปดาห์ก่อน" className="grid h-10 w-10 place-items-center rounded-full border border-line" onClick={() => setWeekStart(addDaysKey(weekStart, -7))}><ChevronLeft size={18} /></button>
          <button className="text-sm font-semibold" onClick={() => setWeekStart(startOfWeekKey(tk))}>สัปดาห์นี้</button>
          <button aria-label="สัปดาห์ถัดไป" className="grid h-10 w-10 place-items-center rounded-full border border-line" onClick={() => setWeekStart(addDaysKey(weekStart, 7))}><ChevronRight size={18} /></button>
        </div>
        <div className="grid grid-cols-[24px_repeat(7,1fr)] gap-1">
          <span />
          {days.map((d) => (
            <button key={d} onClick={() => setForm({ mode: 'new', date: d })} className={cx('pb-1 text-center text-[11px] leading-tight', d === tk ? 'font-bold text-accent' : 'text-muted')}>
              {THAI_WEEKDAYS_SHORT[parseKey(d).getDay()]}<br />{parseKey(d).getDate()}
            </button>
          ))}
          <div className="relative" style={{ height: HEIGHT }}>
            {[8, 12, 16, 20].map((h) => <span key={h} className="absolute right-0.5 text-[9px] text-muted" style={{ top: y(h * 60) - 4 }}>{h}</span>)}
          </div>
          {days.map((d) => {
            const dayOcc = occ.filter((o) => o.date === d);
            const free = commonFree(occ, members, d, wake);
            return (
              <div key={d} className="relative overflow-hidden rounded-lg border border-line bg-card" style={{ height: HEIGHT }}>
                {dayOcc.map((o, i) => {
                  const mine = o.owner === user.uid, both = o.owner === '*';
                  return (
                    <button key={`${o.itemId}${i}`} onClick={() => openOcc(o)} title={displayTitle(o, user.uid)}
                      className={cx('absolute overflow-hidden rounded px-0.5 text-left text-[8px] leading-tight', both ? 'inset-x-0.5 bg-accent text-on-accent' : mine ? 'left-0.5 right-1/2 bg-me' : 'left-1/2 right-0.5 bg-her')}
                      style={{ top: y(o.startMin), height: Math.max(6, y(o.endMin) - y(o.startMin)) }}>
                      {y(o.endMin) - y(o.startMin) > 18 ? displayTitle(o, user.uid) : ''}
                    </button>
                  );
                })}
                {free.map((f) => (
                  <Link key={f.startMin} to={`/appointments/new?date=${d}&start=${fromMinutes(f.startMin)}&end=${fromMinutes(Math.min(f.endMin, 1439))}`} aria-label={`ว่างตรงกัน ${slotText(d, f.startMin, f.endMin)}`}
                    className="absolute inset-x-0.5 rounded border-[1.5px] border-dashed border-both" style={{ top: y(f.startMin), height: y(f.endMin) - y(f.startMin) }} />
                ))}
              </div>
            );
          })}
        </div>
      </Card>
      {best ? (
        <Card className="flex items-center justify-between gap-3">
          <div><p className="font-bold">ว่างตรงกันนานสุด</p><p className="text-sm text-muted">{slotText(best.date, best.startMin, best.endMin)}</p></div>
          <Link to={`/appointments/new?date=${best.date}&start=${fromMinutes(best.startMin)}&end=${fromMinutes(Math.min(best.startMin + 180, best.endMin, 1439))}`}><Pill className="py-1.5 text-sm">นัดเลย</Pill></Link>
        </Card>
      ) : (
        <Card><p className="text-sm text-muted">สัปดาห์นี้ไม่มีช่วงที่ว่างตรงกันเกิน 1 ชม.</p></Card>
      )}
      <p className="text-center text-xs text-muted">แตะวันที่เพื่อเพิ่มตาราง · แตะกรอบเส้นประเพื่อนัด · ช่วงเวลา {wake.start}–{wake.end}</p>
      <BusyForm target={form} onClose={() => setForm(null)} />
    </>
  );
}
