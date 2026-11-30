import { useEffect, useMemo, useState } from 'react';
import { shortThai, THAI_WEEKDAYS } from '../../lib/dates';
import { Button, Chip, cx, Field, inputCls, Sheet } from '../../ui/primitives';
import { TU_SLOTS, type Course, type Timetable } from './model';
import { regToCourses, type ImportPicks } from './regImport';
import { parseRegText, type RegParse } from './regParser';

/**
 * Paste from reg.tu.ac.th → review → import. Class times are not in the copied text
 * (the page shows them only as box positions), so each class gets a time picker here.
 */
export function RegImportSheet({ open, timetable, onClose, onImport }: {
  open: boolean; timetable: Timetable; onClose: () => void; onImport: (courses: Record<string, Course>, semesterLabel?: string) => void;
}) {
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<RegParse | null>(null);
  const [picks, setPicks] = useState<ImportPicks>({});
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setText(''); setParsed(null); setPicks({}); setErr(''); } }, [open]);
  const have = useMemo(() => new Set(Object.values(timetable.courses).map((c) => c.code)), [timetable]);

  function read() {
    const p = parseRegText(text);
    if (!p.courses.length) { setErr('ไม่พบรายวิชาในข้อความ ลองก๊อปทั้งหน้า “ตารางเรียน/สอบ” ใหม่ (Ctrl/⌘+A แล้ว Ctrl/⌘+C)'); return; }
    setParsed(p); setErr('');
    setPicks(Object.fromEntries(p.courses.map((c) => [c.code, { include: !have.has(c.code), times: c.classes.map(() => ({ start: '', end: '' })) }])));
  }
  const setTime = (code: string, i: number, t: { start: string; end: string }) =>
    setPicks({ ...picks, [code]: { ...picks[code], times: picks[code].times.map((x, j) => (j === i ? t : x)) } });

  function doImport() {
    const r = regToCourses(parsed!, picks, timetable);
    if ('error' in r) { setErr(r.error); return; }
    onImport(r.courses, r.semesterLabel);
  }

  const count = parsed ? parsed.courses.filter((c) => picks[c.code]?.include && !have.has(c.code)).length : 0;

  return (
    <Sheet open={open} onClose={onClose} title="นำเข้าจาก reg มธ."
      footer={parsed
        ? <><Button variant="ghost" onClick={() => setParsed(null)}>ย้อนกลับ</Button><span className="flex-1" /><Button disabled={!count} onClick={doImport}>นำเข้า {count} วิชา</Button></>
        : <><span className="flex-1" /><Button disabled={!text.trim()} onClick={read}>อ่านตาราง</Button></>}>
      {!parsed ? (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>เปิด reg.tu.ac.th → ตารางเรียน/สอบ</li>
            <li>กด Ctrl/⌘+A แล้ว Ctrl/⌘+C เพื่อคัดลอกทั้งหน้า</li>
            <li>วางในช่องด้านล่าง</li>
          </ol>
          <Field label="ข้อความจากหน้าตารางเรียน" hint="แอปอ่านแค่รหัสวิชา ชื่อวิชา วันเรียน ห้อง และวันสอบ ไม่เก็บรหัสนักศึกษาหรือชื่อของคุณ">
            <textarea className={cx(inputCls, 'min-h-[160px] py-2')} value={text} onChange={(e) => setText(e.target.value)} placeholder="วางที่นี่" />
          </Field>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">{parsed.semesterLabel ? `ภาค ${parsed.semesterLabel} · ` : ''}เจอ {parsed.courses.length} วิชา · <b className="text-ink">เลือกเวลาเรียนของแต่ละคาบ</b> (หน้า reg ไม่ได้ส่งเวลามาในข้อความ)</p>
          {parsed.courses.map((c) => {
            const p = picks[c.code];
            const exists = have.has(c.code);
            return (
              <div key={c.code} className={cx('grid gap-2 rounded-2xl border border-line p-3', (!p?.include || exists) && 'opacity-60')}>
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--accent)]" disabled={exists} checked={!!p?.include && !exists}
                    onChange={() => setPicks({ ...picks, [c.code]: { ...p, include: !p.include } })} aria-label={`นำเข้า ${c.code}`} />
                  <span className="min-w-0">
                    <span className="block font-semibold">{c.code} {c.name}</span>
                    <span className="block text-xs text-muted">{exists ? 'มีในตารางแล้ว · ข้าม' : c.classes.length ? c.classes.map((x) => THAI_WEEKDAYS[x.day]).join(' · ') : 'ไม่มีคาบเรียนในตาราง'}{c.exams.length ? ` · สอบ ${c.exams.map((e) => shortThai(e.date)).join(', ')}` : ''}</span>
                  </span>
                </label>
                {p?.include && !exists && c.classes.map((x, i) => (
                  <div key={i} className="grid gap-2 rounded-xl bg-pill-bg/40 p-2">
                    <p className="text-sm font-semibold">วัน{THAI_WEEKDAYS[x.day]}{x.room ? ` · ${x.room}` : ''}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="เริ่ม"><input type="time" className={inputCls} value={p.times[i].start} onChange={(e) => setTime(c.code, i, { ...p.times[i], start: e.target.value })} aria-label={`${c.code} วัน${THAI_WEEKDAYS[x.day]} เริ่ม`} /></Field>
                      <Field label="จบ"><input type="time" className={inputCls} value={p.times[i].end} onChange={(e) => setTime(c.code, i, { ...p.times[i], end: e.target.value })} aria-label={`${c.code} วัน${THAI_WEEKDAYS[x.day]} จบ`} /></Field>
                    </div>
                    <div className="flex flex-wrap gap-1">{TU_SLOTS.map(([a, b]) => <Chip key={a + b} className="px-2 text-xs" selected={p.times[i].start === a && p.times[i].end === b} onClick={() => setTime(c.code, i, { start: a, end: b })}>{a}–{b}</Chip>)}</div>
                  </div>
                ))}
              </div>
            );
          })}
        </>
      )}
      {err && <p role="alert" className="rounded-xl bg-warn-bg p-3 text-sm text-warn">{err}</p>}
    </Sheet>
  );
}
