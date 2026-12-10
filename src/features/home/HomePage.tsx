import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { addDaysKey, fromMinutes, keyOf, parseKey, shortThai, startOfWeekKey, THAI_WEEKDAYS, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { DEFAULT_WAKE } from '../auth/profile';
import { useCouple } from '../couple/CoupleProvider';
import { useTheme } from '../theme/ThemeProvider';
import { CycleCalendar } from '../cycle/CycleCalendar';
import { CycleStatusCard } from '../cycle/CycleStatusCard';
import { LogSheet } from '../cycle/LogSheet';
import { PartnerCycleCard } from '../cycle/PartnerCycleCard';
import { PartnerCycleCalendar } from '../cycle/PartnerCycleCalendar';
import { usePartnerCycle } from '../cycle/CycleShareSync';
import { useCycle } from '../cycle/CycleProvider';
import { bestSlot } from '../calendar/freeTime';
import { useOccurrences } from '../calendar/useOccurrences';
import { useAppointments } from '../appointments/apptRepo';
import { pendingForMe, STATUS_TH } from '../appointments/status';
import { needsMyAccept } from '../us/agreements';
import { needsMyAction } from '../us/complaints';
import { useAgreements, useComplaints, useThanks } from '../us/usRepo';
import { Button, Card, cx, Pill, RowLink, Section } from '../../ui/primitives';
import { TogetherCard } from './TogetherCard';
import { MoodCard } from '../mood/MoodCard';
import { ModeBar } from '../family/ModeBar';
import { ModeRedirect } from '../family/ModeRedirect';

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
  const { migrationBlocked } = useCycle();
  const partnerShare = usePartnerCycle();
  const [logDay, setLogDay] = useState<string | null>(null);
  const t = today(), tk = keyOf(t);
  const weekEnd = addDaysKey(startOfWeekKey(tk), 6);
  const occ = useOccurrences(tk, weekEnd);
  const appts = useAppointments();
  const complaints = useComplaints();
  const agreements = useAgreements();
  const thanks = useThanks();
  if (!user || !profile) return null;

  const wake = profile.wakeWindow ?? DEFAULT_WAKE;
  const members: [string, string] | null = partnerId ? [user.uid, partnerId] : null;
  const best = members ? bestSlot(occ, members, tk, weekEnd, wake) : null;
  const next = appts.filter((a) => a.date >= tk && ['pending', 'accepted', 'countered'].includes(a.status)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))[0];
  const needs = couple ? {
    appts: pendingForMe(appts, user.uid),
    complaints: complaints.filter((c) => needsMyAction(c, user.uid, Date.now(), couple.members)).length,
    agreements: agreements.filter((a) => needsMyAccept(a, user.uid)).length,
  } : { appts: 0, complaints: 0, agreements: 0 };
  const anyNeeds = needs.appts + needs.complaints + needs.agreements > 0;
  const lastThanks = thanks.find((x) => x.author !== user.uid);

  return (
    <>
      <ModeRedirect />
      <ModeBar />
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs text-muted">{greeting()} · {THAI_WEEKDAYS[t.getDay()]} {shortThai(tk)}</p>
          <h1 className="text-2xl font-bold">{profile.nickname}</h1>
        </div>
        <div className="flex items-center gap-2">
          {!couple && <Avatar name={profile.nickname} photo={profile.photoURL} tone="me" />}
          <button aria-label="สลับโหมดมืด/สว่าง" onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-pill-bg">{resolved === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
        </div>
      </header>

      {!couple && (
        <Card className="grid gap-3">
          <div><p className="font-bold">จับคู่กับแฟน</p><p className="text-sm text-muted">แล้วจะเห็นเวลาว่างตรงกัน ชวนกันไปเดต และใช้กล่องบ่นด้วยกันได้</p></div>
          <Link to="/pair"><Button className="w-full">เริ่มจับคู่</Button></Link>
        </Card>
      )}

      {couple && partnerId && (
        <TogetherCard since={couple.since} me={{ name: profile.nickname, photo: profile.photoURL }} partner={{ name: partnerName, photo: couple.photos[partnerId] }} />
      )}

      {couple && partnerId && <MoodCard />}

      {anyNeeds && (
        <Section title="รอคุณอยู่">
          <Card className="divide-y divide-line !p-0 overflow-hidden">
            {needs.appts > 0 && <Link to="/appointments" className="block"><RowLink tone="accent">นัดรอคุณตอบ {needs.appts} นัด</RowLink></Link>}
            {needs.complaints > 0 && <Link to="/us" className="block"><RowLink tone="accent">กล่องบ่น {needs.complaints} เรื่อง</RowLink></Link>}
            {needs.agreements > 0 && <Link to="/us" className="block"><RowLink tone="accent">ข้อตกลงรอคุณยอมรับ {needs.agreements} ข้อ</RowLink></Link>}
          </Card>
        </Section>
      )}

      {profile.cycleEnabled && (
        <Section title="รอบเดือนของฉัน" action={<Link to="/cycle/stats" className="text-sm font-semibold text-accent">สถิติ</Link>}>
          <CycleStatusCard soft onLog={migrationBlocked ? undefined : () => setLogDay(tk)} />
          <CycleCalendar onPick={setLogDay} tools={false} />
        </Section>
      )}

      {partnerShare && (
        <Section title={`รอบเดือนของ${partnerName}`}>
          <PartnerCycleCard soft />
          <PartnerCycleCalendar summary={partnerShare} />
        </Section>
      )}

      {couple && (
        <Section title="ครั้งถัดไปของเรา" action={<Link to="/calendar" className="text-sm font-semibold text-accent">ปฏิทิน</Link>}>
          {next ? (
            <Link to="/appointments">
              <Card className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="truncate font-bold">{next.title}</p><p className="text-sm text-muted">{THAI_WEEKDAYS[parseKey(next.date).getDay()]} {shortThai(next.date)} · {next.start}–{next.end}</p></div>
                <Pill tone={STATUS_TH[next.status].tone}>{STATUS_TH[next.status].label}</Pill>
              </Card>
            </Link>
          ) : best ? (
            <Card className="flex items-center justify-between gap-3">
              <div><p className="font-bold">ว่างตรงกัน</p><p className="text-sm text-muted">{THAI_WEEKDAYS[parseKey(best.date).getDay()]} {shortThai(best.date)} · {fromMinutes(best.startMin)}–{fromMinutes(Math.min(best.endMin, 1439))}</p></div>
              <Link to={`/appointments/new?date=${best.date}&start=${fromMinutes(best.startMin)}&end=${fromMinutes(Math.min(best.startMin + 180, best.endMin, 1439))}`}><Button className="min-h-[44px] px-4">ชวนนัด</Button></Link>
            </Card>
          ) : (
            <Card><p className="text-sm text-muted">สัปดาห์นี้ยังไม่มีนัด และยังไม่เจอเวลาว่างตรงกัน</p></Card>
          )}
        </Section>
      )}

      {lastThanks && (
        <footer className="px-1 text-center text-sm text-muted">“{lastThanks.text}” — {partnerName}</footer>
      )}

      <LogSheet dayKey={logDay} onClose={() => setLogDay(null)} />
    </>
  );
}
