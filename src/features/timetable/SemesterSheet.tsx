import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { shortThai } from '../../lib/dates';
import { Button, Field, inputCls, Sheet } from '../../ui/primitives';
import { newId, REGISTRAR_CALENDAR_URL, type Semester } from './model';

const emptySemester = (): Semester => ({ id: newId(), label: '', start: '', end: '', offDays: [] });
const offLabel = (o: string) => { const [a, b] = o.split('..'); return b ? `${shortThai(a)} – ${shortThai(b)}` : shortThai(a); };

export function SemesterSheet({ open, semester, suggestedLabel, onClose, onSave, onNewSemester }: {
  open: boolean; semester: Semester | null; suggestedLabel?: string; onClose: () => void; onSave: (s: Semester) => void; onNewSemester: (keepCourses: boolean) => void;
}) {
  const [s, setS] = useState<Semester>(emptySemester());
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setS(semester ? { ...semester, offDays: [...semester.offDays] } : { ...emptySemester(), label: suggestedLabel ?? '' }); setErr(''); setFrom(''); setTo(''); } }, [open, semester, suggestedLabel]);

  function save() {
    if (!s.start || !s.end) { setErr('ใส่วันเปิดและวันปิดภาค'); return; }
    if (s.end < s.start) { setErr('วันปิดภาคต้องหลังวันเปิดภาค'); return; }
    onSave({ ...s, label: s.label.trim() || 'เทอมนี้' });
  }
  function addOff() {
    if (!from) return;
    setS({ ...s, offDays: [...s.offDays, to && to !== from ? `${from}..${to}` : from] });
    setFrom(''); setTo('');
  }

  return (
    <Sheet open={open} onClose={onClose} title="ตั้งค่าเทอม" footer={<><span className="flex-1" /><Button onClick={save}>บันทึกเทอม</Button></>}>
      <Field label="ชื่อเทอม"><input className={inputCls} value={s.label} onChange={(e) => setS({ ...s, label: e.target.value })} placeholder="เช่น 2/2569" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="วันเปิดภาค"><input type="date" className={inputCls} value={s.start} onChange={(e) => setS({ ...s, start: e.target.value })} /></Field>
        <Field label="วันปิดภาค"><input type="date" className={inputCls} value={s.end} min={s.start} onChange={(e) => setS({ ...s, end: e.target.value })} /></Field>
      </div>
      <p className="text-xs text-muted">ดูวันเปิด–ปิดภาคจากปฏิทินการศึกษาของมหาวิทยาลัย (มธ.: <a className="text-accent underline" href={REGISTRAR_CALENDAR_URL} target="_blank" rel="noreferrer">สำนักทะเบียนฯ</a>)</p>

      <div className="grid gap-2">
        <p className="font-bold">สัปดาห์สอบ / วันงดเรียน</p>
        <p className="text-xs text-muted">ทุกวิชาจะไม่ขึ้นในปฏิทินวันเหล่านี้ และเวลาว่างตรงกันจะคำนวณใหม่</p>
        {s.offDays.map((o, i) => (
          <div key={o + i} className="flex items-center justify-between rounded-xl border border-line px-3 py-2 text-sm">
            <span>{offLabel(o)}</span>
            <button aria-label="ลบวันงดเรียน" onClick={() => setS({ ...s, offDays: s.offDays.filter((_, j) => j !== i) })}><Trash2 size={16} className="text-muted" /></button>
          </div>
        ))}
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <Field label="ตั้งแต่"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="ถึง (ไม่บังคับ)"><input type="date" className={inputCls} value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
          <Button variant="ghost" onClick={addOff} disabled={!from}>เพิ่ม</Button>
        </div>
      </div>
      {err && <p role="alert" className="rounded-xl bg-warn-bg p-3 text-sm text-warn">{err}</p>}

      {semester && (
        <div className="grid gap-2 border-t border-line pt-4">
          <p className="font-bold">เริ่มเทอมใหม่</p>
          <p className="text-xs text-muted">เก็บเทอมนี้เป็นประวัติ ตารางที่ลงปฏิทินไปแล้วยังอยู่ จากนั้นตั้งวันของเทอมใหม่แล้วกด "ลงปฏิทิน"</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => { if (confirm('เริ่มเทอมใหม่โดยคัดลอกวิชาเดิม (ไม่รวมวันสอบ)?')) onNewSemester(true); }}>คัดลอกวิชาเดิม</Button>
            <Button variant="ghost" onClick={() => { if (confirm('เริ่มเทอมใหม่แบบว่างเปล่า?')) onNewSemester(false); }}>เริ่มว่าง</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
