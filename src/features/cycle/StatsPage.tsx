import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { addDays, keyOf, parseKey, shortThai, THAI_MONTHS_SHORT, today } from '../../lib/dates';
import { Card, EmptyState, PageHeader } from '../../ui/primitives';
import { useCycle } from './CycleProvider';
import { MOODS, SYMPTOMS } from './model';

function Bars({ items, avg }: { items: { label: string; value: number }[]; avg?: number }) {
  const max = Math.max(1, ...items.map((i) => i.value), avg ?? 0) * 1.15;
  return (
    <div className="relative flex h-40 items-end gap-2 pt-5">
      {avg && <div className="absolute inset-x-0 border-t-2 border-dashed border-accent" style={{ bottom: `${(avg / max) * 100}%` }} />}
      {items.map((it, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-xs font-bold">{it.value}</span>
          <div className="w-full max-w-[32px] rounded-t-lg bg-accent" style={{ height: `${(it.value / max) * 112}px` }} />
          <span className="text-[10px] text-muted">{it.label}</span>
        </div>
      ))}
    </div>
  );
}

function HBars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <ul className="grid gap-2">
      {rows.map(([l, n]) => (
        <li key={l} className="grid grid-cols-[110px_1fr_28px] items-center gap-2 text-sm">
          <span>{l}</span>
          <span className="h-3 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-accent" style={{ width: `${(n / max) * 100}%` }} /></span>
          <span className="text-right font-bold tabular-nums">{n}</span>
        </li>
      ))}
    </ul>
  );
}

const lbl = (d: Date) => `${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]}`;

export function StatsPage() {
  const { model, entries } = useCycle();
  const t = today();
  const valid = model.cycles.filter((c) => c.valid);
  const v = model.variability;
  const regularity = v == null ? 'ต้องมี 3 รอบขึ้นไป' : v <= 2 ? 'สม่ำเสมอมาก' : v <= 4 ? 'สม่ำเสมอ' : 'ไม่สม่ำเสมอ';
  const keys = Object.keys(entries).sort();
  const sym: Record<string, number> = {}, mood: Record<string, number> = {};
  keys.forEach((k) => { entries[k].symptoms?.forEach((s) => (sym[s] = (sym[s] || 0) + 1)); entries[k].moods?.forEach((s) => (mood[s] = (mood[s] || 0) + 1)); });
  const symRows = SYMPTOMS.map(([id, l]) => [l, sym[id] || 0] as [string, number]).filter((r) => r[1]).sort((a, b) => b[1] - a[1]);
  const moodRows = MOODS.map(([id, em, l]) => [`${em} ${l}`, mood[id] || 0] as [string, number]).filter((r) => r[1]).sort((a, b) => b[1] - a[1]);
  const sexKeys = keys.filter((k) => entries[k].isSex && k <= keyOf(t));
  const last30 = sexKeys.filter((k) => k >= keyOf(addDays(t, -29))).length;

  return (
    <>
      <PageHeader title="สถิติรอบเดือน" right={<Link to="/cycle" aria-label="กลับ" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card"><ChevronLeft size={20} /></Link>} />
      <div className="grid grid-cols-2 gap-3">
        <Kpi label="รอบเฉลี่ย" value={`${model.avgCycle}`} unit="วัน" note={valid.length ? `จาก ${Math.min(valid.length, 6)} รอบ` : 'ค่าตั้งต้น'} />
        <Kpi label="ประจำเดือนเฉลี่ย" value={`${model.avgPeriod}`} unit="วัน" />
        <Kpi label="รอบถัดไป" value={model.nextStart ? shortThai(keyOf(model.nextStart)) : '—'} small note={model.daysUntil == null ? '' : model.daysUntil >= 0 ? `อีก ${model.daysUntil} วัน` : `ช้า ${-model.daysUntil} วัน`} />
        <Kpi label="ความสม่ำเสมอ" value={regularity} small note={v == null ? '' : `± ${v.toFixed(1)} วัน`} />
      </div>
      <Card>
        <h2 className="mb-1 font-bold">ความยาวรอบ</h2>
        {valid.length >= 2 ? <Bars items={valid.slice(-8).map((c) => ({ label: lbl(c.start), value: c.length }))} avg={model.avgCycle} /> : <p className="text-sm text-muted">บันทึกอย่างน้อย 3 รอบเพื่อดูแนวโน้ม</p>}
      </Card>
      {(symRows.length > 0 || moodRows.length > 0) && (
        <Card className="grid gap-4">
          {symRows.length > 0 && <div><h2 className="mb-2 font-bold">อาการที่พบบ่อย</h2><HBars rows={symRows.slice(0, 6)} /></div>}
          {moodRows.length > 0 && <div><h2 className="mb-2 font-bold">อารมณ์</h2><HBars rows={moodRows} /></div>}
        </Card>
      )}
      <Card>
        <h2 className="mb-1 font-bold">เพศสัมพันธ์ <span className="text-xs font-normal text-muted">(เห็นเฉพาะคุณ)</span></h2>
        <p className="text-sm">30 วันล่าสุด <b>{last30}</b> ครั้ง · ทั้งหมด <b>{sexKeys.length}</b> ครั้ง</p>
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">ประวัติรอบ</h2>
        {model.periods.length ? (
          <table className="w-full text-sm tabular-nums">
            <thead><tr className="text-left text-xs text-muted"><th className="py-1">เริ่ม</th><th className="text-right">ประจำเดือน</th><th className="text-right">รอบ</th></tr></thead>
            <tbody>
              {model.periods.slice().reverse().slice(0, 12).map((p, i) => {
                const c = model.cycles.find((c) => +c.start === +p.start);
                return <tr key={+p.start} className="border-t border-line"><td className="py-2">{shortThai(keyOf(p.start))} {parseKey(keyOf(p.start)).getFullYear() + 543}</td><td className="text-right">{p.length} วัน</td><td className="text-right">{c ? `${c.length} วัน` : i === 0 ? 'ปัจจุบัน' : '—'}</td></tr>;
              })}
            </tbody>
          </table>
        ) : <EmptyState title="ยังไม่มีบันทึก" />}
      </Card>
    </>
  );
}

function Kpi({ label, value, unit, note, small }: { label: string; value: string; unit?: string; note?: string; small?: boolean }) {
  return (
    <Card className="grid gap-0.5 p-3">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <span className={small ? 'text-lg font-bold' : 'text-3xl font-bold tabular-nums'}>{value}{unit && <small className="ml-1 text-sm font-normal">{unit}</small>}</span>
      {note && <span className="text-xs text-muted">{note}</span>}
    </Card>
  );
}
