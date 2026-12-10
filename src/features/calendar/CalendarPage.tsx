import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, GraduationCap, Heart, Lock, Plus, Repeat as RepeatIcon } from 'lucide-react';
import { addDaysKey, fromMinutes, keyOf, parseKey, shortThai, THAI_MONTHS, THAI_WEEKDAYS, THAI_WEEKDAYS_SHORT, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { DEFAULT_WAKE } from '../auth/profile';
import { useCouple } from '../couple/CoupleProvider';
import { Button, Card, cx, EmptyState, PageHeader, Pill, Sheet } from '../../ui/primitives';
import { useBusy } from './busyRepo';
import { BusyForm, type BusyFormTarget } from './BusyForm';
import { bestSlot, commonFree } from './freeTime';
import { dayMarks, monthGridKeys, timeText } from './monthGrid';
import { displayTitle, repeatLabel, type Occurrence } from './recurrence';
import { useOccurrences } from './useOccurrences';

export const slotText = (date: string, s: number, e: number) => `${shortThai(date)} · ${fromMinutes(s)}–${fromMinutes(e)}`;
const apptLink = (date: string, s: number, e: number) => `/appointments/new?date=${date}&start=${fromMinutes(s)}&end=${fromMinutes(Math.min(e, 1439))}`;

export function CalendarPage() {
  const { user, profile } = useAuth();
  const { couple, partnerId, partnerName } = useCouple();
  const items = useBusy();
  const tk = keyOf(today());
  const [view, setView] = useState(() => { const t = today(); return { y: t.getFullYear(), m: t.getMonth() }; });
  const [selected, setSelected] = useState(tk);
  const [detail, setDetail] = useState<Occurrence | null>(null);
  const [form, setForm] = useState<BusyFormTarget>(null);
  const grid = useMemo(() => monthGridKeys(view.y, view.m), [view]);
  const occ = useOccurrences(grid[0], grid[grid.length - 1]);
  const wake = profile?.wakeWindow ?? DEFAULT_WAKE;

  if (!couple || !user || !partnerId) {
    return (
      <>
        <PageHeader title="ปฏิทินของเรา" />
        <EmptyState title="จับคู่กับแฟนก่อน" body="ปฏิทินร่วมจะหาเวลาที่ว่างตรงกันให้อัตโนมัติ" action={<Link to="/pair"><Button>จับคู่กับแฟน</Button></Link>} />
      </>
    );
  }
  const me = user.uid;
  const members: [string, string] = [me, partnerId];
  const myName = profile?.nickname ?? 'ฉัน';
  const ownerName = (o: Occurrence) => (o.owner === '*' ? 'นัดของเรา' : o.owner === me ? myName : partnerName);
  const monthPrefix = `${view.y}-${String(view.m + 1).padStart(2, '0')}`;
  const shift = (n: number) => setView(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  function goToday() { const t = today(); setView({ y: t.getFullYear(), m: t.getMonth() }); setSelected(tk); }
  function pick(key: string) {
    setSelected(key);
    if (!key.startsWith(monthPrefix)) { const d = parseKey(key); setView({ y: d.getFullYear(), m: d.getMonth() }); }
  }

  const dayOcc = occ.filter((o) => o.date === selected);
  const free = commonFree(occ, members, selected, wake);
  const sd = parseKey(selected);
  const bestFrom = tk > grid[0] ? tk : grid[0];
  const bestTo = addDaysKey(bestFrom, 6) < grid[grid.length - 1] ? addDaysKey(bestFrom, 6) : grid[grid.length - 1];
  const best = bestFrom <= bestTo ? bestSlot(occ, members, bestFrom, bestTo, wake) : null;
  const detailItem = detail && !detail.itemId.startsWith('appt:') ? items.find((i) => i.id === detail.itemId) : undefined;

  return (
    <>
      <PageHeader title="ปฏิทินของเรา" right={<div className="flex gap-2">
        <Link to="/timetable" aria-label="ตารางเรียน" className="tap grid h-11 w-11 place-items-center rounded-full border border-line bg-card"><GraduationCap size={18} /></Link>
        <Button className="min-h-[44px] px-3" onClick={() => setForm({ mode: 'new', date: selected })}><Plus size={16} /> เพิ่มตาราง</Button>
      </div>} />
      <Card className="grid gap-3 p-3">
        <div className="flex items-center justify-between">
          <button aria-label="เดือนก่อน" className="tap grid h-11 w-11 place-items-center rounded-full border border-line" onClick={() => shift(-1)}><ChevronLeft size={18} /></button>
          <span className="font-bold">{THAI_MONTHS[view.m]} {view.y + 543}</span>
          <button aria-label="เดือนถัดไป" className="tap grid h-11 w-11 place-items-center rounded-full border border-line" onClick={() => shift(1)}><ChevronRight size={18} /></button>
        </div>
        {selected !== tk && <button className="justify-self-center rounded-full bg-pill-bg px-3 py-1 text-xs font-semibold text-pill-ink" onClick={goToday}>กลับไปวันนี้</button>}
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">{THAI_WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}</div>
        <div className="grid grid-cols-7 gap-1" role="grid">
          {grid.map((key) => {
            const d = parseKey(key);
            const inMonth = key.startsWith(monthPrefix);
            const isToday = key === tk, isSel = key === selected;
            const mk = dayMarks(occ, key, me);
            const label = [key, isToday && 'วันนี้', mk.me && `${myName}มีตาราง`, mk.partner && `${partnerName}มีตาราง`, mk.both && 'มีนัด'].filter(Boolean).join(', ');
            return (
              <button key={key} onClick={() => pick(key)} aria-label={label} aria-pressed={isSel} aria-current={isToday ? 'date' : undefined}
                className={cx('relative flex aspect-square flex-col items-center gap-1 rounded-xl pt-1 text-sm transition',
                  'bg-card', isSel && 'ring-2 ring-accent', !inMonth && 'opacity-40')}>
                <span className={cx('grid h-7 w-7 place-items-center rounded-full leading-none', isToday ? 'bg-accent font-bold text-on-accent' : isSel && 'font-bold')}>{d.getDate()}</span>
                {mk.both && <Heart data-heart size={13} strokeWidth={2.5} className="absolute right-1 top-1 fill-accent text-accent" aria-hidden />}
                {/* Fixed-height bar area so cells never shift: top bar = me, bottom bar = partner. */}
                <span className="mt-auto mb-1.5 grid w-4/5 gap-[3px]" aria-hidden>
                  <i data-bar={mk.me ? 'me' : undefined} className={cx('h-[5px] rounded-full', mk.me ? !mk.meColor && 'bg-me-mark' : 'bg-transparent')} style={mk.meColor ? { background: mk.meColor } : undefined} />
                  <i data-bar={mk.partner ? 'partner' : undefined} className={cx('h-[5px] rounded-full', mk.partner ? !mk.partnerColor && 'bg-her-mark' : 'bg-transparent')} style={mk.partnerColor ? { background: mk.partnerColor } : undefined} />
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1"><i className="grid h-4 w-4 place-items-center rounded-full bg-accent text-[9px] font-bold text-on-accent">{today().getDate()}</i>วันนี้</span>
          <span className="flex items-center gap-1"><i className="h-1 w-3 rounded-full bg-me-mark" />{myName}</span>
          <span className="flex items-center gap-1"><i className="h-1 w-3 rounded-full bg-her-mark" />{partnerName}</span>
          <span className="flex items-center gap-1"><Heart size={11} strokeWidth={2.5} className="fill-accent text-accent" aria-hidden />นัดของเรา</span>
        </div>
      </Card>

      <section aria-label="ตารางวันที่เลือก" className="grid grid-cols-[minmax(0,1fr)] gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-bold">{THAI_WEEKDAYS[sd.getDay()]} {sd.getDate()} {THAI_MONTHS[sd.getMonth()]}</h2>
          {selected === tk && <Pill className="py-0.5 text-xs">วันนี้</Pill>}
        </div>
        {dayOcc.length === 0 && <Card><p className="text-sm text-muted">ทั้งคู่ยังไม่มีตารางวันนี้ · กด "เพิ่มตาราง" ด้านบนเพื่อใส่ตารางของคุณ</p></Card>}
        {[...dayOcc.map((o) => ({ at: o.startMin, o })), ...free.map((f) => ({ at: f.startMin, f }))]
          .sort((a, b) => a.at - b.at)
          .map((row, i) => 'o' in row ? (() => { const o = row.o; return (
          <button key={`${o.itemId}${i}`} onClick={() => setDetail(o)}
            className="flex items-center gap-3 rounded-card border border-line bg-card p-3 text-left">
            <i className={cx('h-10 w-1.5 shrink-0 rounded-full', !o.color && (o.owner === '*' ? 'bg-accent' : o.owner === me ? 'bg-me-mark' : 'bg-her-mark'))} style={o.color ? { background: o.color } : undefined} aria-hidden />
            <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">{timeText(o.startMin, o.endMin)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{displayTitle(o, me)}</span>
              <span className="block text-xs text-muted">{ownerName(o)}</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-muted" />
          </button>
          ); })() : (
          <Link key={`free${row.f.startMin}`} to={apptLink(selected, row.f.startMin, row.f.endMin)} aria-label={`ว่างตรงกัน ${slotText(selected, row.f.startMin, row.f.endMin)} นัดเลย`}
            className="flex items-center justify-between gap-3 rounded-card border-[1.5px] border-dashed border-both p-3 text-sm">
            <span><b className="tabular-nums">{timeText(row.f.startMin, row.f.endMin)}</b> <span className="text-muted">ว่างตรงกัน</span></span>
            <Pill className="py-1 text-xs">นัด</Pill>
          </Link>
        ))}
      </section>

      {best && (
        <Card className="flex items-center justify-between gap-3">
          <div><p className="font-bold">ว่างตรงกันนานสุด 7 วันนี้</p><p className="text-sm text-muted">{slotText(best.date, best.startMin, best.endMin)}</p></div>
          <Link className="-my-2 inline-flex min-h-[44px] items-center" to={apptLink(best.date, best.startMin, Math.min(best.startMin + 180, best.endMin))}><Pill className="py-1.5 text-sm">นัดเลย</Pill></Link>
        </Card>
      )}
      <p className="text-center text-xs text-muted">ช่วงที่นับว่าว่าง {wake.start}–{wake.end}</p>

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail ? displayTitle(detail, me) : ''}
        footer={detail && (detail.owner === me && detailItem?.courseId
          ? <Link to="/timetable"><Button>แก้ในตารางเรียน</Button></Link>
          : detail.owner === me && detailItem
          ? <Button onClick={() => { setForm({ mode: 'edit', item: detailItem, date: detail.date }); setDetail(null); }}>แก้ไข</Button>
          : detail.owner === '*' ? <Link to="/appointments"><Button>ดูนัดทั้งหมด</Button></Link> : undefined)}>
        {detail && (
          <dl className="grid grid-cols-[88px_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-muted">วันที่</dt><dd>{THAI_WEEKDAYS[parseKey(detail.date).getDay()]} {shortThai(detail.date)}</dd>
            <dt className="text-muted">เวลา</dt><dd className="tabular-nums">{timeText(detail.startMin, detail.endMin)}</dd>
            <dt className="text-muted">ของ</dt><dd>{ownerName(detail)}</dd>
            {detailItem && <><dt className="text-muted">ทำซ้ำ</dt><dd className="flex items-center gap-1"><RepeatIcon size={14} aria-hidden />{repeatLabel(detailItem.repeat)}</dd></>}
            {detail.private && <><dt className="text-muted">ความเป็นส่วนตัว</dt><dd className="flex items-center gap-1"><Lock size={14} aria-hidden />{detail.owner === me ? 'แฟนเห็นแค่ว่า "ไม่ว่าง"' : 'แฟนตั้งเป็นส่วนตัว'}</dd></>}
          </dl>
        )}
      </Sheet>
      <BusyForm target={form} onClose={() => setForm(null)} />
    </>
  );
}
