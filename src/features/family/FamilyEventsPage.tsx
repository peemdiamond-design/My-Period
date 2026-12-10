import { useState } from 'react';
import { keyOf, shortThai, today } from '../../lib/dates';
import { Button, Card, Chip, EmptyState, Field, inputCls, PageHeader, Pill, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { familyRepo, useFamilyEvents } from './familyRepo';
import { FamilyGate } from './FamilyGate';
import { RSVP_TH, rsvpCount, type FamilyEvent, type Rsvp } from './model';
import type { FamilyPageCtx } from './useFamilyPage';

export function FamilyEventsPage() {
  return <FamilyGate>{(ctx) => <Events ctx={ctx} />}</FamilyGate>;
}

type Draft = { id?: string; title: string; date: string; start: string; end: string; place: string };

function Events({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, admin, nameOf } = ctx;
  const toast = useToast();
  const events = useFamilyEvents(f.id);
  const tk = keyOf(today());
  const [draft, setDraft] = useState<Draft | null>(null);
  const upcoming = events.filter((e) => e.date >= tk).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const past = events.filter((e) => e.date < tk).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  const save = async () => {
    if (!draft) return;
    const e = { title: draft.title.trim(), date: draft.date, start: draft.start, end: draft.end, place: draft.place.trim() };
    if (!e.title || e.end <= e.start) { toast('ใส่ชื่อนัด และเวลาจบต้องหลังเวลาเริ่ม'); return; }
    try { if (draft.id) await familyRepo.updateEvent(f.id, draft.id, e); else await familyRepo.addEvent(f.id, uid, e); setDraft(null); toast('บันทึกนัดแล้ว'); }
    catch { toast('บันทึกไม่สำเร็จ'); }
  };
  const answer = (e: FamilyEvent, r: Rsvp) => void familyRepo.rsvp(f.id, e.id, uid, r).catch(() => toast('ตอบไม่สำเร็จ'));

  const card = (e: FamilyEvent) => {
    const c = rsvpCount(e, f.members);
    return (
      <Card key={e.id} className="grid gap-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-bold">{e.title}</p>
            <p className="text-sm text-muted">{shortThai(e.date)} · {e.start}–{e.end}{e.place ? ` · ${e.place}` : ''}</p>
            <p className="text-xs text-muted">ชวนโดย {nameOf(e.by)}</p>
          </div>
          {e.by === uid && (
            <button type="button" className="text-sm font-bold text-accent" onClick={() => setDraft({ id: e.id, title: e.title, date: e.date, start: e.start, end: e.end, place: e.place ?? '' })}>แก้</button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="ตอบนัด">
          {(['yes', 'maybe', 'no'] as Rsvp[]).map((r) => <Chip key={r} selected={e.rsvp[uid] === r} onClick={() => answer(e, r)}>{RSVP_TH[r]}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {f.members.map((m) => (
            <Pill key={m} tone={e.rsvp[m] === 'yes' ? 'ok' : e.rsvp[m] === 'no' ? 'muted' : e.rsvp[m] === 'maybe' ? 'warn' : 'muted'}>
              {nameOf(m)}: {e.rsvp[m] ? RSVP_TH[e.rsvp[m]] : 'ยังไม่ตอบ'}
            </Pill>
          ))}
        </div>
        <p className="text-xs text-muted">ไป {c.yes} · ไม่แน่ใจ {c.maybe} · ไม่ไป {c.no} · ยังไม่ตอบ {c.none}</p>
        {(e.by === uid || admin) && <button type="button" className="justify-self-start -mx-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-xs text-muted underline underline-offset-2" onClick={() => void familyRepo.removeEvent(f.id, e.id).catch(() => toast('ลบไม่สำเร็จ'))}>ลบนัดนี้</button>}
      </Card>
    );
  };

  return (
    <>
      <PageHeader title="นัดครอบครัว" sub={f.name} right={<Button onClick={() => setDraft({ title: '', date: tk, start: '18:00', end: '20:00', place: '' })}>+ ชวน</Button>} />
      {upcoming.length ? upcoming.map(card) : <EmptyState title="ยังไม่มีนัด" body="ชวนกินข้าว ไปเที่ยว หรือนัดไหว้พระ ทุกคนตอบ ไป/ไม่ไป ได้" />}
      {past.length > 0 && <><p className="px-1 text-sm font-bold text-muted">ที่ผ่านมา</p>{past.map(card)}</>}
      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'แก้นัด' : 'ชวนทั้งบ้าน'} footer={<Button className="w-full" onClick={() => void save()}>บันทึก</Button>}>
        {draft && (
          <div className="grid gap-3">
            <Field label="ทำอะไร"><input className={inputCls} value={draft.title} maxLength={80} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="กินข้าวเย็นวันศุกร์" /></Field>
            <Field label="วัน"><input type="date" className={inputCls} value={draft.date} min={tk} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="เริ่ม"><input type="time" className={inputCls} value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} /></Field>
              <Field label="จบ"><input type="time" className={inputCls} value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} /></Field>
            </div>
            <Field label="ที่ไหน (ไม่ใส่ก็ได้)"><input className={inputCls} value={draft.place} maxLength={80} onChange={(e) => setDraft({ ...draft, place: e.target.value })} /></Field>
          </div>
        )}
      </Sheet>
    </>
  );
}
