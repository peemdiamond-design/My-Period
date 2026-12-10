import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarHeart, PackageOpen, Footprints, Home as HomeIcon, LogOut, MessageSquareHeart, NotebookPen, PartyPopper, Settings } from 'lucide-react';
import { DateKindIcon } from './icons';
import { keyOf, shortThai, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { MoodSheet, Person, useNow } from '../mood/MoodCard';
import { agoTh, readEntry } from '../mood/moods';
import { Card, cx, HeroCard, Pill, RowLink, Section } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { familyRepo, useChores, useFamilyEvents, useImportantDates, usePantry } from './familyRepo';
import { expiryState, expiryText, isLow } from './pantry';
import { useBusy } from '../calendar/busyRepo';
import { addDaysKey } from '../../lib/dates';
import { upcomingExams } from './model';
import { FamilyGate } from './FamilyGate';
import { ModeBar } from './ModeBar';
import { choreFor, DATE_KIND_TH, isDone, nextOccurrence, RSVP_TH, rsvpCount } from './model';
import type { FamilyPageCtx } from './useFamilyPage';

const NONE: string[] = [];

export function FamilyHomePage() {
  return <FamilyGate>{(ctx) => <Home ctx={ctx} />}</FamilyGate>;
}

function Home({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, nameOf } = ctx;
  const { profile } = useAuth();
  const toast = useToast();
  const now = useNow();
  const [moodOpen, setMoodOpen] = useState(false);
  const events = useFamilyEvents(f.id);
  const chores = useChores(f.id);
  const dates = useImportantDates(f.id);
  const tk = keyOf(today());
  const next = events.filter((e) => e.date >= tk).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))[0];
  const myChores = chores.filter((c) => choreFor(c, tk).includes(uid));
  const soon = dates.map((d) => ({ d, n: nextOccurrence(d, tk) })).filter((x) => x.n.days <= 30).sort((a, b) => a.n.days - b.n.days).slice(0, 3);
  const myPresence = f.presence?.[uid]?.s;
  const sharers = f.members.filter((m) => f.examShare?.[m]);
  const busy = useBusy(sharers.length ? sharers : NONE);
  const exams = upcomingExams(busy, sharers, tk, addDaysKey(tk, 14));
  const pantry = usePantry(f.id);
  const expiring = pantry.filter((p) => ['expired', 'soon'].includes(expiryState(p, tk))).sort((a, b) => (a.expiry ?? '').localeCompare(b.expiry ?? ''));
  const lowCount = pantry.filter(isLow).length;

  const setPresence = async (s: 'home' | 'out') => {
    try { await familyRepo.setPresence(f.id, uid, s); toast(s === 'home' ? 'บอกทุกคนแล้วว่าถึงบ้าน 🏠' : 'บอกทุกคนแล้วว่าออกจากบ้าน 👋'); }
    catch { toast('ส่งไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  };
  const others = f.members.filter((m) => m !== uid);

  return (
    <>
      <ModeBar />
      <HeroCard>
        <p className="text-sm opacity-90">บ้านเรา · {f.members.length} คน</p>
        <h1 className="text-2xl font-bold">{f.name}</h1>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void setPresence('home')} aria-pressed={myPresence === 'home'}
            className={cx('flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl text-sm font-bold', myPresence === 'home' ? 'bg-white text-[var(--pill-ink)]' : 'bg-white/25')}>
            <HomeIcon size={18} aria-hidden /> ถึงบ้านแล้ว
          </button>
          <button type="button" onClick={() => void setPresence('out')} aria-pressed={myPresence === 'out'}
            className={cx('flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl text-sm font-bold', myPresence === 'out' ? 'bg-white text-[var(--pill-ink)]' : 'bg-white/25')}>
            <LogOut size={18} aria-hidden /> ออกจากบ้าน
          </button>
        </div>
      </HeroCard>

      <section aria-label="ตอนนี้ทุกคนรู้สึก" className="rounded-[26px] border border-line bg-[linear-gradient(160deg,rgba(233,119,74,.12),rgba(78,154,91,.12))] p-4">
        <p className="text-sm font-semibold text-muted">ตอนนี้ทุกคนรู้สึก</p>
        <div className="mood-compact mt-1 grid grid-cols-3 gap-1">
          <Person name={profile?.nickname ?? 'ฉัน'} entry={readEntry(f.moods?.[uid])} now={now} mine onOpen={() => setMoodOpen(true)} />
          {others.map((m) => <Person key={m} name={nameOf(m)} entry={readEntry(f.moods?.[m])} now={now} />)}
        </div>
        {others.some((m) => f.presence?.[m]) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {others.filter((m) => f.presence?.[m]).map((m) => (
              <Pill key={m} tone={f.presence![m].s === 'home' ? 'ok' : 'muted'}>{f.presence![m].s === 'home' ? <HomeIcon size={13} aria-hidden /> : <Footprints size={13} aria-hidden />} {nameOf(m)} {f.presence![m].s === 'home' ? 'อยู่บ้าน' : 'ออกไปแล้ว'} · {agoTh(f.presence![m].at, now)}</Pill>
            ))}
          </div>
        )}
        <MoodSheet open={moodOpen} onClose={() => setMoodOpen(false)} currentRaw={f.moods?.[uid]} target={{ kind: 'family', id: f.id }} />
      </section>

      <Section title="นัดถัดไปของบ้าน" action={<Link to={`/f/${f.id}/events`} className="-mx-2 inline-flex min-h-[44px] items-center px-2 text-sm font-bold text-accent">ทั้งหมด</Link>}>
        {next ? (
          <Link to={`/f/${f.id}/events`}><Card>
            <p className="font-bold">{next.title}</p>
            <p className="text-sm text-muted">{shortThai(next.date)} · {next.start}–{next.end}{next.place ? ` · ${next.place}` : ''}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Pill tone="ok">ไป {rsvpCount(next, f.members).yes}</Pill>
              {!next.rsvp[uid] ? <Pill>ยังไม่ได้ตอบ</Pill> : <Pill tone="muted">ฉัน: {RSVP_TH[next.rsvp[uid]]}</Pill>}
            </div>
          </Card></Link>
        ) : <Link to={`/f/${f.id}/events`}><Card className="text-sm text-muted">ยังไม่มีนัด · ชวนกินข้าวหรือไปเที่ยวกันไหม</Card></Link>}
      </Section>

      <Section title="งานของฉันวันนี้" action={<Link to={`/f/${f.id}/chores`} className="-mx-2 inline-flex min-h-[44px] items-center px-2 text-sm font-bold text-accent">งานบ้าน</Link>}>
        <Card className="grid gap-1.5">
          {myChores.length ? myChores.map((c) => (
            <label key={c.id} className="flex min-h-[44px] items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={isDone(c, tk)}
                onChange={(e) => void familyRepo.tickChore(f.id, c.id, tk, uid, e.target.checked).catch(() => toast('บันทึกไม่สำเร็จ'))} />
              <span className={cx(isDone(c, tk) && 'text-muted line-through')}>{c.title}</span>
            </label>
          )) : <p className="flex items-center gap-1.5 text-sm text-muted"><PartyPopper size={16} aria-hidden /> วันนี้ไม่มีงานของคุณ</p>}
        </Card>
      </Section>

      {(expiring.length > 0 || lowCount > 0) && (
        <Section title="ของในบ้าน" action={<Link to={`/f/${f.id}/shopping?tab=pantry`} className="-mx-2 inline-flex min-h-[44px] items-center px-2 text-sm font-bold text-accent">ดูทั้งหมด</Link>}>
          <Link to={`/f/${f.id}/shopping?tab=pantry`} className="block">
            <Card className="grid gap-2">
              {expiring.slice(0, 3).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-1.5"><PackageOpen size={16} aria-hidden className="shrink-0 text-accent" /><span className="truncate">{p.name}</span></span>
                  <Pill tone={expiryState(p, tk) === 'expired' ? 'danger' : 'warn'}>{expiryText(p.expiry!, tk)}</Pill>
                </div>
              ))}
              {expiring.length > 3 && <p className="text-xs text-muted">และอีก {expiring.length - 3} อย่าง</p>}
              {lowCount > 0 && <p className="text-xs text-muted">ใกล้หมด {lowCount} อย่าง</p>}
            </Card>
          </Link>
        </Section>
      )}

      {exams.length > 0 && (
        <Section title="สอบที่ใกล้ถึง">
          <Card className="grid gap-2">
            {exams.map((e) => (
              <div key={e.id + e.date} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-1.5"><NotebookPen size={16} aria-hidden className="shrink-0 text-accent" /><span className="truncate"><b>{nameOf(e.owner)}</b> {e.title || 'สอบ'}{e.start ? ` · ${e.start}` : ''}</span></span>
                <Pill tone={e.date <= addDaysKey(tk, 1) ? 'accent' : 'muted'}>{e.date === tk ? 'วันนี้' : e.date === addDaysKey(tk, 1) ? 'พรุ่งนี้' : shortThai(e.date)}</Pill>
              </div>
            ))}
          </Card>
        </Section>
      )}

      {soon.length > 0 && (
        <Section title="วันสำคัญที่ใกล้ถึง">
          <Card className="grid gap-2">
            {soon.map(({ d, n }) => (
              <div key={d.id} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5"><DateKindIcon kind={d.kind} /> {d.title}{n.age ? ` (${DATE_KIND_TH[d.kind] === 'วันเกิด' ? `${n.age} ปี` : `ปีที่ ${n.age}`})` : ''}</span>
                <Pill tone={n.days <= 3 ? 'accent' : 'muted'}>{n.days === 0 ? 'วันนี้!' : `อีก ${n.days} วัน`}</Pill>
              </div>
            ))}
          </Card>
        </Section>
      )}

      <Card className="divide-y divide-line p-0">
        <Link to={`/f/${f.id}/events`} className="block"><RowLink detail={<CalendarHeart size={18} aria-hidden />}>นัดครอบครัว</RowLink></Link>
        <Link to={`/f/${f.id}/board`} className="block"><RowLink detail={<MessageSquareHeart size={18} aria-hidden />}>กระดานบ้าน · กติกา ข้อเสนอ ขอบคุณ วันสำคัญ</RowLink></Link>
        <Link to={`/f/${f.id}/settings`} className="block"><RowLink detail={<Settings size={18} aria-hidden />}>สมาชิกและตั้งค่าบ้าน</RowLink></Link>
      </Card>
    </>
  );
}
