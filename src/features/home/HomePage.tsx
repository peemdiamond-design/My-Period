import { Link } from 'react-router-dom';
import { ChevronRight, Moon, Sun } from 'lucide-react';
import { addDaysKey, diffDays, fromMinutes, keyOf, parseKey, shortThai, startOfWeekKey, THAI_WEEKDAYS_SHORT, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { DEFAULT_WAKE } from '../auth/profile';
import { useCouple } from '../couple/CoupleProvider';
import { useTheme } from '../theme/ThemeProvider';
import { CycleStatusCard } from '../cycle/CycleStatusCard';
import { PartnerCycleCard } from '../cycle/PartnerCycleCard';
import { usePartnerCycle } from '../cycle/CycleShareSync';
import { bestSlot, freeMinutesByDay } from '../calendar/freeTime';
import { useOccurrences } from '../calendar/useOccurrences';
import { useAppointments } from '../appointments/apptRepo';
import { STATUS_TH } from '../appointments/status';
import { needsMyAction } from '../us/complaints';
import { useComplaints, useThanks } from '../us/usRepo';
import { Button, Card, cx, Pill } from '../../ui/primitives';

function Avatar({ name, photo, tone }: { name: string; photo?: string | null; tone: 'me' | 'her' }) {
  return photo
    ? <img src={photo} alt="" referrerPolicy="no-referrer" className="h-9 w-9 rounded-full border-2 border-[var(--bg)] object-cover" />
    : <span className={cx('grid h-9 w-9 place-items-center rounded-full border-2 border-[var(--bg)] text-sm font-bold', tone === 'me' ? 'bg-me' : 'bg-her')}>{(name || '?')[0]}</span>;
}

const greeting = () => { const h = new Date().getHours(); return h < 11 ? 'อรุณสวัสดิ์' : h < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น'; };

export function HomePage() {
  const { user, profile } = useAuth();
  const { couple, partnerId, partnerName } = useCouple();
  const { resolved, setMode } = useTheme();
  const partnerShare = usePartnerCycle();
  const tk = keyOf(today());
  const weekStart = startOfWeekKey(tk);
  const occ = useOccurrences(weekStart, addDaysKey(weekStart, 6));
  const appts = useAppointments();
  const complaints = useComplaints();
  const thanks = useThanks();
  if (!user || !profile) return null;
  const wake = profile.wakeWindow ?? DEFAULT_WAKE;
  const members: [string, string] | null = partnerId ? [user.uid, partnerId] : null;
  const bars = members ? freeMinutesByDay(occ, members, weekStart, 7, wake) : [];
  const best = members ? bestSlot(occ, members, tk, addDaysKey(weekStart, 6), wake) : null;
  const maxBar = Math.max(60, ...bars.map((b) => b.minutes));
  const next = appts.filter((a) => a.date >= tk && ['pending', 'accepted', 'countered'].includes(a.status)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))[0];
  const waiting = couple ? complaints.filter((c) => needsMyAction(c, user.uid, Date.now(), couple.members)).length : 0;
  const lastThanks = thanks.find((t) => t.author !== user.uid);
  const days = couple?.since ? diffDays(parseKey(couple.since), today()) + 1 : null;

  return (
    <>
      <div className="flex items-center justify-between">
        <div><p className="text-xs text-muted">{greeting()}</p><h1 className="text-xl font-bold">{profile.nickname}</h1></div>
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2"><Avatar name={profile.nickname} photo={profile.photoURL} tone="me" />{couple && partnerId && <Avatar name={partnerName} photo={couple.photos[partnerId]} tone="her" />}</div>
          <button aria-label="สลับโหมด" onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')} className="grid h-9 w-9 place-items-center rounded-full border border-line bg-card">{resolved === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
        </div>
      </div>

      {!couple && (
        <Card className="grid gap-2">
          <p className="font-bold">จับคู่กับแฟน</p>
          <p className="text-sm text-muted">แล้วจะเห็นเวลาว่างตรงกัน ชวนกันไปเดต และใช้กล่องบ่นด้วยกันได้</p>
          <Link to="/pair"><Button className="w-full">เริ่มจับคู่</Button></Link>
        </Card>
      )}

      {partnerShare ? <PartnerCycleCard /> : profile.cycleEnabled ? <Link to="/cycle"><CycleStatusCard /></Link> : null}
      {partnerShare && profile.cycleEnabled && <Link to="/cycle" className="flex items-center justify-between rounded-card border border-line bg-card px-4 py-3 text-sm font-semibold">รอบเดือนของฉัน <ChevronRight size={18} /></Link>}

      {members && (
        <Link to="/calendar">
          <Card>
            <div className="flex items-center justify-between"><b className="text-sm">ว่างตรงกันสัปดาห์นี้</b>{best && <Pill>{bars.filter((b) => b.minutes > 0).length} วัน</Pill>}</div>
            <div className="mt-2 grid h-14 grid-cols-7 items-end gap-1.5">
              {bars.map((b) => <span key={b.date} className={cx('rounded-md', best?.date === b.date ? 'bg-accent' : 'bg-pill-bg')} style={{ height: `${Math.max(8, (b.minutes / maxBar) * 100)}%` }} />)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1.5 text-center text-[10px] text-muted">{bars.map((b) => <span key={b.date} className={b.date === tk ? 'font-bold text-accent' : ''}>{THAI_WEEKDAYS_SHORT[parseKey(b.date).getDay()]}</span>)}</div>
            <p className="mt-2 text-sm font-semibold text-accent">{best ? `${shortThai(best.date)} ${fromMinutes(best.startMin)}–${fromMinutes(best.endMin)} · ว่างทั้งคู่` : 'ยังไม่เจอช่วงว่างตรงกันสัปดาห์นี้'}</p>
          </Card>
        </Link>
      )}

      {next && (
        <Link to="/appointments">
          <Card className="flex items-center justify-between gap-3">
            <div><b className="text-sm">{next.title}</b><p className="text-xs text-muted">{shortThai(next.date)} · {next.start}</p></div>
            <Pill tone={STATUS_TH[next.status].tone}>{STATUS_TH[next.status].label}</Pill>
          </Card>
        </Link>
      )}

      {couple && (
        <Link to="/us">
          <Card className="flex items-center justify-between gap-3">
            <div><b className="text-sm">กล่องบ่น</b><p className="text-xs text-muted">{waiting ? `${waiting} เรื่องรอคุณ` : 'ไม่มีเรื่องค้าง'}</p></div>
            <ChevronRight size={18} className="text-accent" />
          </Card>
        </Link>
      )}

      {lastThanks && <Card><p className="text-xs text-muted">{partnerName} ขอบคุณคุณ</p><p className="mt-1">{lastThanks.text}</p></Card>}
      {days && <p className="text-center text-sm text-muted">คบกันมา <b className="text-accent">{days.toLocaleString('th-TH')}</b> วัน</p>}
    </>
  );
}
