import { useMemo, useState } from 'react';
import { addDaysKey, fromMinutes, keyOf, shortThai, today, toMinutes } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { DEFAULT_WAKE } from '../auth/profile';
import { useBusy } from '../calendar/busyRepo';
import { expandBusy, type Occurrence } from '../calendar/recurrence';
import { Card, Chip, cx, PageHeader, Pill, Section } from '../../ui/primitives';
import { useFamilyEvents } from './familyRepo';
import { FamilyGate } from './FamilyGate';
import { familySlots } from './model';
import type { FamilyPageCtx } from './useFamilyPage';

export function FamilyCalendarPage() {
  return <FamilyGate>{(ctx) => <Cal ctx={ctx} />}</FamilyGate>;
}

function Cal({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, nameOf } = ctx;
  const { profile } = useAuth();
  const tk = keyOf(today());
  const end = addDaysKey(tk, 6);
  const [day, setDay] = useState(tk);
  const busy = useBusy(f.members);
  const events = useFamilyEvents(f.id);
  const occ = useMemo<Occurrence[]>(() => {
    // A family event makes everyone who said "ไป" busy.
    const ev = events.filter((e) => e.date >= tk && e.date <= end).flatMap((e) =>
      Object.entries(e.rsvp).filter(([, r]) => r === 'yes').map(([m]) => ({ itemId: `fev:${e.id}:${m}`, owner: m, date: e.date, startMin: toMinutes(e.start), endMin: toMinutes(e.end), title: e.title, private: false })));
    return [...expandBusy(busy, tk, end), ...ev];
  }, [busy, events, tk, end]);
  const wake = profile?.wakeWindow ?? DEFAULT_WAKE;
  const slots = familySlots(occ, f.members, tk, end, wake, 60, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(tk, i));
  const dayOcc = occ.filter((o) => o.date === day).sort((a, b) => a.startMin - b.startMin);

  return (
    <>
      <PageHeader title="ปฏิทินบ้าน" sub="เวลาไม่ว่างของทุกคนในบ้าน 7 วันข้างหน้า" />
      <Section title="ช่วงที่ว่างตรงกันมากที่สุด">
        <Card className="grid gap-2">
          {slots.length ? slots.map((s) => (
            <div key={s.date + s.startMin} className="flex items-center justify-between gap-2 text-sm">
              <span><b>{shortThai(s.date)}</b> {fromMinutes(s.startMin)}–{fromMinutes(s.endMin)}</span>
              <Pill tone={s.free.length === f.members.length ? 'ok' : 'muted'}>
                {s.free.length === f.members.length ? `ว่างครบ ${s.free.length} คน` : `ว่าง ${s.free.length}/${f.members.length} (ขาด${f.members.filter((m) => !s.free.includes(m)).map(nameOf).join(', ')})`}
              </Pill>
            </div>
          )) : <p className="text-sm text-muted">ยังไม่เจอช่วงว่างตรงกัน 1 ชม. ขึ้นไปในสัปดาห์นี้</p>}
          <p className="text-xs text-muted">นับเฉพาะช่วงตื่น {wake.start}–{wake.end} ของคุณ</p>
        </Card>
      </Section>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
        {days.map((d) => <Chip key={d} selected={d === day} onClick={() => setDay(d)}>{shortThai(d)}</Chip>)}
      </div>
      <Section title={`ไม่ว่าง ${shortThai(day)}`}>
        <Card className="grid gap-2">
          {dayOcc.length ? dayOcc.map((o) => (
            <div key={o.itemId + o.date} className="flex items-center justify-between gap-2 text-sm">
              <span className={cx('font-semibold')}>{nameOf(o.owner)}</span>
              <span className="truncate text-muted">{fromMinutes(o.startMin)}–{fromMinutes(o.endMin)} · {o.private && !o.title ? 'ไม่ว่าง' : o.title || 'ไม่ว่าง'}</span>
            </div>
          )) : <p className="text-sm text-muted">ทุกคนว่างทั้งวัน</p>}
        </Card>
      </Section>
    </>
  );
}
