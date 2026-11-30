import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { THAI_WEEKDAYS_SHORT, toMinutes } from '../../lib/dates';
import { Switch } from '../cycle/LogSheet';
import { Button, Chip, cx, Field, inputCls, Sheet } from '../../ui/primitives';
import { COURSE_COLORS, KIND_TH, newId, TU_SLOTS, type Course, type Session, type SessionKind } from './model';

export type CourseTarget = { id: string; course: Course; isNew: boolean } | null;

export function blankCourse(day: number, usedColors: string[]): Course {
  const color = COURSE_COLORS.find((c) => !usedColors.includes(c)) ?? COURSE_COLORS[0];
  return { name: '', code: '', color, private: false, sessions: { [newId()]: { day, start: '09:30', end: '12:30', kind: 'lecture' } }, exams: {} };
}

/** Returns an error message, or null when the course can be saved. */
export function validateCourse(c: Course): string | null {
  if (!c.name.trim()) return 'ใส่ชื่อวิชาก่อน';
  if (!Object.keys(c.sessions).length) return 'เพิ่มอย่างน้อย 1 คาบ';
  for (const s of Object.values(c.sessions)) if (toMinutes(s.end) <= toMinutes(s.start)) return 'เวลาจบต้องหลังเวลาเริ่ม';
  for (const e of Object.values(c.exams)) {
    if (!e.date) return 'ใส่วันที่สอบ';
    if (e.start && e.end && toMinutes(e.end) <= toMinutes(e.start)) return 'เวลาจบต้องหลังเวลาเริ่ม';
  }
  return null;
}

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function CourseSheet({ target, onClose, onSave, onDelete }: { target: CourseTarget; onClose: () => void; onSave: (id: string, c: Course) => void; onDelete: (id: string) => void }) {
  const [c, setC] = useState<Course | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { setC(target ? structuredClone(target.course) : null); setErr(''); }, [target]);
  if (!target || !c) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;

  const setSession = (id: string, patch: Partial<Session>) => setC({ ...c, sessions: { ...c.sessions, [id]: { ...c.sessions[id], ...patch } } });
  const removeSession = (id: string) => { const s = { ...c.sessions }; delete s[id]; setC({ ...c, sessions: s }); };
  const addSession = () => { const last = Object.values(c.sessions).at(-1); setC({ ...c, sessions: { ...c.sessions, [newId()]: last ? { ...last } : { day: 1, start: '09:30', end: '12:30', kind: 'lecture' } } }); };
  const setExam = (id: string, patch: Partial<Course['exams'][string]>) => setC({ ...c, exams: { ...c.exams, [id]: { ...c.exams[id], ...patch } } });
  const removeExam = (id: string) => { const e = { ...c.exams }; delete e[id]; setC({ ...c, exams: e }); };

  function save() {
    const e = validateCourse(c!);
    if (e) { setErr(e); return; }
    onSave(target!.id, { ...c!, name: c!.name.trim(), code: c!.code?.trim() || undefined });
  }

  return (
    <Sheet open onClose={onClose} title={target.isNew ? 'เพิ่มวิชา' : 'แก้ไขวิชา'}
      footer={<>
        {!target.isNew && <Button variant="danger" onClick={() => { if (confirm('ลบวิชานี้? คาบเรียนในปฏิทินจะถูกลบตอนกด "ลงปฏิทิน" ครั้งถัดไป')) onDelete(target.id); }}>ลบ</Button>}
        <span className="flex-1" />
        <Button onClick={save}>บันทึกวิชา</Button>
      </>}>
      <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3">
        <Field label="รหัสวิชา"><input className={inputCls} value={c.code ?? ''} onChange={(e) => setC({ ...c, code: e.target.value })} placeholder="CN201" /></Field>
        <Field label="ชื่อวิชา"><input className={inputCls} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="Data Structures" /></Field>
      </div>
      <div className="grid gap-2">
        <span className="text-sm font-semibold">สี</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="สีวิชา">
          {COURSE_COLORS.map((col) => (
            <button key={col} role="radio" aria-checked={c.color === col} aria-label={col} onClick={() => setC({ ...c, color: col })}
              className={cx('h-9 w-9 rounded-full border-2', c.color === col ? 'border-ink' : 'border-transparent')} style={{ background: col }} />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <div><p className="font-semibold">ส่วนตัว</p><p className="text-xs text-muted">แฟนเห็นแค่ “ไม่ว่าง” ไม่เห็นชื่อวิชา</p></div>
        <Switch on={c.private} onToggle={() => setC({ ...c, private: !c.private })} label="วิชาส่วนตัว" />
      </div>

      <div className="grid gap-3">
        <p className="font-bold">คาบเรียน</p>
        {Object.entries(c.sessions).map(([id, s]) => (
          <div key={id} className="grid gap-2 rounded-2xl border border-line p-3">
            <div className="flex flex-wrap gap-1">{DAY_ORDER.map((d) => <Chip key={d} className="min-w-[40px] px-2" selected={s.day === d} onClick={() => setSession(id, { day: d })}>{THAI_WEEKDAYS_SHORT[d]}</Chip>)}</div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="เริ่ม"><input type="time" step={900} className={inputCls} value={s.start} onChange={(e) => setSession(id, { start: e.target.value })} /></Field>
              <Field label="จบ"><input type="time" step={900} className={inputCls} value={s.end} onChange={(e) => setSession(id, { end: e.target.value })} /></Field>
            </div>
            <div className="flex flex-wrap gap-1">{TU_SLOTS.map(([a, b]) => <Chip key={a + b} className="px-2 text-xs" selected={s.start === a && s.end === b} onClick={() => setSession(id, { start: a, end: b })}>{a}–{b}</Chip>)}</div>
            <Field label="ห้อง"><input className={inputCls} value={s.room ?? ''} onChange={(e) => setSession(id, { room: e.target.value || undefined })} placeholder="ไม่บังคับ" /></Field>
            <div className="flex flex-wrap gap-1" role="group" aria-label="ประเภทคาบ">{(Object.keys(KIND_TH) as SessionKind[]).map((k) => <Chip key={k} className="px-3" selected={s.kind === k} onClick={() => setSession(id, { kind: k })}>{KIND_TH[k]}</Chip>)}</div>
            {Object.keys(c.sessions).length > 1 && <button className="flex items-center gap-1 justify-self-end text-sm text-muted" onClick={() => removeSession(id)}><Trash2 size={14} /> ลบคาบนี้</button>}
          </div>
        ))}
        <Button variant="ghost" onClick={addSession}>+ เพิ่มคาบ (เช่น แล็บ)</Button>
      </div>

      <div className="grid gap-3">
        <p className="font-bold">วันสอบ</p>
        {Object.entries(c.exams).map(([id, e]) => (
          <div key={id} className="grid gap-2 rounded-2xl border border-line p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <Field label="วันที่สอบ"><input type="date" className={inputCls} value={e.date} onChange={(ev) => setExam(id, { date: ev.target.value })} /></Field>
              <button aria-label="ลบวันสอบ" className="grid h-11 w-10 place-items-center text-muted" onClick={() => removeExam(id)}><Trash2 size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="เริ่มสอบ"><input type="time" className={inputCls} value={e.start ?? ''} onChange={(ev) => setExam(id, { start: ev.target.value || undefined })} /></Field>
              <Field label="จบสอบ"><input type="time" className={inputCls} value={e.end ?? ''} onChange={(ev) => setExam(id, { end: ev.target.value || undefined })} /></Field>
            </div>
          </div>
        ))}
        <Button variant="ghost" onClick={() => setC({ ...c, exams: { ...c.exams, [newId()]: { date: '' } } })}>+ เพิ่มวันสอบ</Button>
      </div>
      {err && <p role="alert" className="rounded-xl bg-warn-bg p-3 text-sm text-warn">{err}</p>}
    </Sheet>
  );
}
