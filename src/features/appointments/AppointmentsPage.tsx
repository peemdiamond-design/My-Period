import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarPlus, MapPin, Plus } from 'lucide-react';
import { addDaysKey, fromMinutes, keyOf, shortThai, toMinutes, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { DEFAULT_WAKE } from '../auth/profile';
import { useCouple } from '../couple/CoupleProvider';
import { commonFree } from '../calendar/freeTime';
import { useOccurrences } from '../calendar/useOccurrences';
import { Button, Card, Chip, EmptyState, Field, inputCls, PageHeader, Pill, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { apptRepo, useAppointments } from './apptRepo';
import { downloadIcs } from './ics';
import { STATUS_TH, transition, type Appt, type ApptAction } from './status';
import { safeHttpsUrl } from './safeUrl';

type Slot = { date: string; start: string; end: string };

function suggestSlots(occ: ReturnType<typeof useOccurrences>, members: [string, string], from: string, wake: { start: string; end: string }): Slot[] {
  const out: Slot[] = [];
  for (let i = 0; i < 7 && out.length < 6; i++) {
    const d = addDaysKey(from, i);
    for (const f of commonFree(occ, members, d, wake)) {
      const s = Math.max(f.startMin, toMinutes('10:00'));
      if (f.endMin - s < 60) continue;
      out.push({ date: d, start: fromMinutes(s), end: fromMinutes(Math.min(s + 180, f.endMin, 1439)) });
      if (out.length >= 6) break;
    }
  }
  return out;
}

function ApptForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: Slot | null }) {
  const { user, profile } = useAuth();
  const { couple, partnerId, partnerName } = useCouple();
  const toast = useToast();
  const tk = keyOf(today());
  const occ = useOccurrences(tk, addDaysKey(tk, 7));
  const slots = useMemo(() => (user && partnerId ? suggestSlots(occ, [user.uid, partnerId], tk, profile?.wakeWindow ?? DEFAULT_WAKE) : []), [occ, user, partnerId, tk, profile]);
  const [title, setTitle] = useState('');
  const [slot, setSlot] = useState<Slot>({ date: tk, start: '19:00', end: '21:00' });
  const [place, setPlace] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(''); setPlace(''); setMapsUrl(''); setNote(''); setErr('');
    setSlot(initial ?? slots[0] ?? { date: tk, start: '19:00', end: '21:00' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  async function send() {
    if (!title.trim()) return setErr('ตั้งชื่อนัดก่อน');
    if (toMinutes(slot.end) <= toMinutes(slot.start)) return setErr('เวลาจบต้องหลังเวลาเริ่ม');
    if (mapsUrl.trim() && !safeHttpsUrl(mapsUrl.trim())) return setErr('ลิงก์แผนที่ต้องขึ้นต้นด้วย https://');
    await apptRepo.create(couple!.id, { createdBy: user!.uid, title: title.trim(), ...slot, place: place.trim() || undefined, mapsUrl: mapsUrl.trim() || undefined, note: note.trim() || undefined, status: 'pending', updatedAt: Date.now(), updatedBy: user!.uid });
    onClose(); toast(`ส่งคำชวนให้ ${partnerName} แล้ว`);
  }

  return (
    <Sheet open={open} onClose={onClose} title={`ชวน ${partnerName}`} footer={<><span className="flex-1" /><Button variant="ghost" onClick={onClose}>ยกเลิก</Button><Button onClick={send}>ส่งคำชวน</Button></>}>
      <Field label="นัดอะไร"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น ดินเนอร์ครบรอบ" /></Field>
      {slots.length > 0 && (
        <section className="grid gap-2">
          <span className="text-sm font-semibold">ช่วงที่ว่างทั้งคู่</span>
          <div className="flex flex-wrap gap-2">
            {slots.map((s) => <Chip key={`${s.date}${s.start}`} selected={slot.date === s.date && slot.start === s.start} onClick={() => setSlot(s)}>{shortThai(s.date)} {s.start}</Chip>)}
          </div>
        </section>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Field label="วันที่"><input type="date" className={inputCls} value={slot.date} onChange={(e) => setSlot({ ...slot, date: e.target.value })} /></Field>
        <Field label="เริ่ม"><input type="time" className={inputCls} value={slot.start} onChange={(e) => setSlot({ ...slot, start: e.target.value })} /></Field>
        <Field label="จบ"><input type="time" className={inputCls} value={slot.end} onChange={(e) => setSlot({ ...slot, end: e.target.value })} /></Field>
      </div>
      <Field label="สถานที่ (ไม่บังคับ)"><input className={inputCls} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="ชื่อร้าน / ที่" /></Field>
      <Field label="ลิงก์ Google Maps (ไม่บังคับ)"><input className={inputCls} value={mapsUrl} onChange={(e) => setMapsUrl(e.target.value)} placeholder="https://maps.app.goo.gl/…" inputMode="url" /></Field>
      <Field label="โน้ต (ไม่บังคับ)"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      {err && <p role="alert" className="text-sm text-warn">{err}</p>}
    </Sheet>
  );
}

function CounterSheet({ appt, onClose }: { appt: Appt | null; onClose: () => void }) {
  const { user } = useAuth();
  const { couple } = useCouple();
  const [s, setS] = useState<Slot>({ date: '', start: '', end: '' });
  useEffect(() => { if (appt) setS({ date: appt.date, start: appt.start, end: appt.end }); }, [appt]);
  if (!appt) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  return (
    <Sheet open onClose={onClose} title="เสนอเวลาใหม่" footer={<><span className="flex-1" /><Button variant="ghost" onClick={onClose}>ยกเลิก</Button>
      <Button onClick={async () => { await apptRepo.apply(couple!.id, transition(appt, user!.uid, 'counter', { ...s, by: user!.uid })); onClose(); }}>ส่ง</Button></>}>
      <div className="grid grid-cols-3 gap-2">
        <Field label="วันที่"><input type="date" className={inputCls} value={s.date} onChange={(e) => setS({ ...s, date: e.target.value })} /></Field>
        <Field label="เริ่ม"><input type="time" className={inputCls} value={s.start} onChange={(e) => setS({ ...s, start: e.target.value })} /></Field>
        <Field label="จบ"><input type="time" className={inputCls} value={s.end} onChange={(e) => setS({ ...s, end: e.target.value })} /></Field>
      </div>
    </Sheet>
  );
}

export function ApptCard({ a }: { a: Appt }) {
  const { user } = useAuth();
  const { couple, partnerName } = useCouple();
  const toast = useToast();
  const [counter, setCounter] = useState<Appt | null>(null);
  if (!user || !couple) return null;
  const me = user.uid, mine = a.createdBy === me;
  const act = async (action: ApptAction) => { try { await apptRepo.apply(couple.id, transition(a, me, action)); } catch { toast('ทำรายการนี้ไม่ได้'); } };
  const st = STATUS_TH[a.status];
  const sub = a.status === 'countered' && a.counter ? `${a.counter.by === me ? 'คุณ' : partnerName} เสนอ ${shortThai(a.counter.date)} ${a.counter.start}` : `${shortThai(a.date)} · ${a.start}–${a.end}`;
  return (
    <Card className="grid gap-2">
      <div className="flex items-start justify-between gap-2">
        <div><p className="font-bold">{a.title}</p><p className="text-sm text-muted">{sub}</p>
          {a.place && <p className="mt-0.5 flex items-center gap-1 text-sm"><MapPin size={14} />{safeHttpsUrl(a.mapsUrl) ? <a className="underline" href={safeHttpsUrl(a.mapsUrl)} target="_blank" rel="noreferrer noopener">{a.place}</a> : a.place}</p>}
          {a.note && <p className="text-sm text-muted">{a.note}</p>}
        </div>
        <Pill tone={st.tone}>{st.label}</Pill>
      </div>
      <div className="flex flex-wrap gap-2">
        {a.status === 'pending' && !mine && <><Button className="min-h-[38px]" onClick={() => act('accept')}>ตอบรับ</Button><Button variant="ghost" className="min-h-[38px]" onClick={() => setCounter(a)}>เสนอเวลาใหม่</Button><Button variant="ghost" className="min-h-[38px]" onClick={() => act('decline')}>ปฏิเสธ</Button></>}
        {a.status === 'countered' && mine && <><Button className="min-h-[38px]" onClick={() => act('accept')}>ตกลงเวลาใหม่</Button><Button variant="ghost" className="min-h-[38px]" onClick={() => act('decline')}>ไม่สะดวก</Button></>}
        {a.status === 'accepted' && <Button variant="ghost" className="min-h-[38px]" onClick={() => downloadIcs(a)}><CalendarPlus size={16} />เพิ่มลงปฏิทินมือถือ</Button>}
        {['pending', 'accepted', 'countered'].includes(a.status) && (mine || a.status === 'accepted') && <Button variant="ghost" className="min-h-[38px]" onClick={() => act('cancel')}>ยกเลิกนัด</Button>}
      </div>
      <CounterSheet appt={counter} onClose={() => setCounter(null)} />
    </Card>
  );
}

export function AppointmentsPage({ create = false }: { create?: boolean }) {
  const { couple, partnerName } = useCouple();
  const list = useAppointments();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const initial = params.get('date') ? { date: params.get('date')!, start: params.get('start') ?? '19:00', end: params.get('end') ?? '21:00' } : null;
  const [open, setOpen] = useState(create);
  useEffect(() => { setOpen(create); }, [create]);
  const tk = keyOf(today());
  const upcoming = list.filter((a) => a.date >= tk && ['pending', 'accepted', 'countered'].includes(a.status)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const past = list.filter((a) => !upcoming.includes(a)).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start)).slice(0, 10);

  if (!couple) return <><PageHeader title="นัด" /><EmptyState title="จับคู่กับแฟนก่อน" body="แล้วชวนกันไปเดตจากช่วงที่ว่างตรงกันได้เลย" action={<Link to="/pair"><Button>จับคู่กับแฟน</Button></Link>} /></>;
  return (
    <>
      <PageHeader title="นัด" sub={`ชวน ${partnerName} จากช่วงที่ว่างตรงกัน`} right={<Button className="min-h-[44px] px-3" onClick={() => setOpen(true)}><Plus size={16} />ชวนเดต</Button>} />
      <h2 className="text-sm font-semibold text-muted">กำลังจะถึง</h2>
      {upcoming.length ? upcoming.map((a) => <ApptCard key={a.id} a={a} />) : <EmptyState title="ยังไม่มีนัด" body="กด “ชวนเดต” หรือแตะช่วงว่างตรงกันในปฏิทิน" />}
      {past.length > 0 && <><h2 className="text-sm font-semibold text-muted">ที่ผ่านมา</h2>{past.map((a) => <ApptCard key={a.id} a={a} />)}</>}
      <ApptForm open={open} initial={initial} onClose={() => { setOpen(false); if (create) nav('/appointments', { replace: true }); }} />
    </>
  );
}
