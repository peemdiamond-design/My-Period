import { useEffect, useState } from 'react';
import { THAI_WEEKDAYS_SHORT, toMinutes } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { useCouple } from '../couple/CoupleProvider';
import { Switch } from '../cycle/LogSheet';
import { Button, Chip, Field, inputCls, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { busyRepo } from './busyRepo';
import { defaultWeeklyDays, repeatLabel, type BusyItem, type Repeat } from './recurrence';

export type BusyFormTarget = { mode: 'new'; date: string } | { mode: 'edit'; item: BusyItem; date: string } | null;

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function BusyForm({ target, onClose }: { target: BusyFormTarget; onClose: () => void }) {
  const { user } = useAuth();
  const { couple } = useCouple();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('12:00');
  const [priv, setPriv] = useState(false);
  const [repeat, setRepeat] = useState<Repeat>({ freq: 'none' });
  const [until, setUntil] = useState('');
  const [err, setErr] = useState('');
  const [askScope, setAskScope] = useState<null | 'save' | 'delete'>(null);

  useEffect(() => {
    if (!target) return;
    setErr(''); setAskScope(null);
    if (target.mode === 'new') {
      setTitle(''); setDate(target.date); setAllDay(false); setStart('09:00'); setEnd('12:00'); setPriv(false); setRepeat({ freq: 'none' }); setUntil('');
    } else {
      const it = target.item;
      setTitle(it.title); setDate(it.date); setAllDay(it.allDay); setStart(it.start ?? '09:00'); setEnd(it.end ?? '12:00'); setPriv(it.private); setRepeat(it.repeat);
      setUntil(it.repeat.freq !== 'none' ? it.repeat.until ?? '' : '');
    }
  }, [target]);

  if (!target || !user || !couple) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const editing = target.mode === 'edit' ? target.item : null;
  const isSeries = !!editing && editing.repeat.freq !== 'none';
  const weeklyDays = repeat.freq === 'weekly' ? repeat.days : [];
  const firstChipDays = defaultWeeklyDays(date || target.date);

  function build(): Omit<BusyItem, 'id'> | null {
    if (!title.trim()) { setErr('ใส่ชื่อรายการก่อน'); return null; }
    if (!allDay && toMinutes(end) <= toMinutes(start)) { setErr('เวลาจบต้องหลังเวลาเริ่ม'); return null; }
    let r: Repeat = repeat;
    if (repeat.freq !== 'none') {
      const { until: _old, ...rest } = repeat; // eslint-disable-line @typescript-eslint/no-unused-vars
      void _old;
      r = until ? { ...rest, until } as Repeat : rest as Repeat;
    }
    return { owner: user!.uid, title: title.trim(), private: priv, date, allDay, ...(allDay ? {} : { start, end }), repeat: r, exceptions: editing?.exceptions ?? [] };
  }

  async function save(scope: 'all' | 'one' = 'all') {
    const item = build();
    if (!item) return;
    const cid = couple!.id;
    if (editing && scope === 'one') {
      await busyRepo.excludeDate(cid, editing.id, target!.date);
      await busyRepo.add(cid, { ...item, date: target!.date, repeat: { freq: 'none' }, exceptions: [] });
    } else if (editing) {
      await busyRepo.update(cid, editing.id, item);
    } else {
      await busyRepo.add(cid, item);
    }
    onClose(); toast('บันทึกตารางแล้ว');
  }

  async function remove(scope: 'all' | 'one') {
    if (!editing) return;
    if (scope === 'one') await busyRepo.excludeDate(couple!.id, editing.id, target!.date);
    else await busyRepo.remove(couple!.id, editing.id, user!.uid);
    onClose(); toast('ลบแล้ว');
  }

  const toggleDay = (d: number) => {
    const next = weeklyDays.includes(d) ? weeklyDays.filter((x) => x !== d) : [...weeklyDays, d];
    setRepeat(next.length ? { freq: 'weekly', days: next } : { freq: 'none' });
  };

  if (askScope) {
    const act = askScope === 'save' ? save : remove;
    return (
      <Sheet open onClose={() => setAskScope(null)} title={askScope === 'save' ? 'แก้รายการที่ซ้ำ' : 'ลบรายการที่ซ้ำ'}>
        <p className="text-sm text-muted">{repeatLabel(editing!.repeat)}</p>
        <Button variant="ghost" onClick={() => act('one')}>เฉพาะวันนี้</Button>
        <Button variant={askScope === 'delete' ? 'danger' : 'primary'} onClick={() => act('all')}>ทั้งชุด</Button>
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={editing ? 'แก้ไขตาราง' : 'เพิ่มตารางของฉัน'}
      footer={<>
        {editing && <Button variant="danger" onClick={() => (isSeries ? setAskScope('delete') : remove('all'))}>ลบ</Button>}
        <span className="flex-1" />
        <Button variant="ghost" onClick={onClose}>ยกเลิก</Button>
        <Button onClick={() => (isSeries ? setAskScope('save') : save('all'))}>บันทึก</Button>
      </>}
    >
      <Field label="ชื่อ"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น เรียน Calculus, ทำงาน" /></Field>
      <Field label="วันที่"><input type="date" className={inputCls} value={date} onChange={(e) => { setDate(e.target.value); if (repeat.freq === 'weekly' && repeat.days.length === 1) setRepeat({ freq: 'weekly', days: defaultWeeklyDays(e.target.value) }); }} /></Field>
      <div className="flex items-center justify-between"><span className="font-semibold">ทั้งวัน</span><Switch on={allDay} onToggle={() => setAllDay(!allDay)} label="ทั้งวัน" /></div>
      {!allDay && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="เริ่ม"><input type="time" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="จบ"><input type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
      )}
      <section className="grid gap-2">
        <span className="font-semibold">ทำซ้ำ</span>
        <div className="flex flex-wrap gap-2">
          <Chip selected={repeat.freq === 'weekly' && repeat.days.length === 1 && repeat.days[0] === firstChipDays[0]} onClick={() => setRepeat({ freq: 'weekly', days: firstChipDays })}>{repeatLabel({ freq: 'weekly', days: firstChipDays })}</Chip>
          <Chip selected={repeat.freq === 'none'} onClick={() => setRepeat({ freq: 'none' })}>ไม่ซ้ำ</Chip>
          <Chip selected={repeat.freq === 'daily'} onClick={() => setRepeat({ freq: 'daily' })}>ทุกวัน</Chip>
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="วันในสัปดาห์">
          {WEEK_ORDER.map((d) => <Chip key={d} className="min-w-[44px]" selected={weeklyDays.includes(d)} onClick={() => toggleDay(d)}>{THAI_WEEKDAYS_SHORT[d]}</Chip>)}
        </div>
        {repeat.freq !== 'none' && <Field label="ซ้ำถึงวันที่ (ไม่บังคับ)" hint="เช่น วันจบเทอม"><input type="date" className={inputCls} value={until} min={date} onChange={(e) => setUntil(e.target.value)} /></Field>}
      </section>
      <div className="flex items-center justify-between gap-3">
        <div><span className="font-semibold">ส่วนตัว</span><p className="text-xs text-muted">แฟนจะเห็นแค่ว่า "ไม่ว่าง"</p></div>
        <Switch on={priv} onToggle={() => setPriv(!priv)} label="ส่วนตัว" />
      </div>
      {err && <p role="alert" className="text-sm text-warn">{err}</p>}
    </Sheet>
  );
}
