import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { keyOf, parseKey, shortThai, THAI_MONTHS_SHORT, THAI_WEEKDAYS, today } from '../../lib/dates';
import { Card, Chip, cx, EmptyState, PageHeader } from '../../ui/primitives';
import { useCycle } from './CycleProvider';
import { intimacyStats, type IntimacyRange } from './intimacy';
import { LogSheet } from './LogSheet';
import { cycleDayOf, MOODS, PHASE_TH, phaseOf, PROTECTION_TH, SYMPTOMS } from './model';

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
  const [loveRange, setLoveRange] = useState<IntimacyRange>('180');
  const [logLimit, setLogLimit] = useState(10);
  const [open, setOpen] = useState<string | null>(null);
  const love = intimacyStats(entries, model, t, loveRange);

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
      <Card className="grid gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">เพศสัมพันธ์ 🤎 <span className="text-xs font-normal text-muted">(เห็นเฉพาะคุณ)</span></h2>
          <div className="flex gap-1" role="group" aria-label="ช่วงเวลา">
            {([['90', '3 ด.'], ['180', '6 ด.'], ['all', 'ทั้งหมด']] as [IntimacyRange, string][]).map(([v, l]) => (
              <Chip key={v} selected={loveRange === v} onClick={() => setLoveRange(v)}>{l}</Chip>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Kpi label="เดือนนี้" value={`${love.thisMonth}`} unit="ครั้ง" />
          <Kpi label="30 วันล่าสุด" value={`${love.last30}`} unit="ครั้ง" />
          <Kpi label="ครั้งล่าสุด" value={love.lastDaysAgo == null ? '—' : love.lastDaysAgo === 0 ? 'วันนี้' : love.lastDaysAgo === 1 ? 'เมื่อวาน' : `${love.lastDaysAgo} วันก่อน`} small />
          <Kpi label="ในช่วงที่เลือก" value={`${love.inRange}`} unit="ครั้ง" note={`ช่วงเจริญพันธุ์ ${love.fertileInRange} ครั้ง`} />
        </div>
        {love.inRange > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-bold">การป้องกัน</h3>
            <div className="flex h-3 overflow-hidden rounded-full bg-line" role="img"
              aria-label={`ป้องกัน ${love.protection.protected} ไม่ป้องกัน ${love.protection.unprotected} ไม่ระบุ ${love.protection.unsure}`}>
              <span className="bg-ok" style={{ width: `${(love.protection.protected / love.inRange) * 100}%` }} />
              <span className="bg-accent" style={{ width: `${(love.protection.unprotected / love.inRange) * 100}%` }} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-muted">
              <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-ok" />ป้องกัน {love.protection.protected}</span>
              <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-accent" />ไม่ป้องกัน {love.protection.unprotected}</span>
              <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-line" />ไม่ระบุ {love.protection.unsure}</span>
            </div>
          </div>
        )}
        <div>
          <h3 className="text-sm font-bold">รายเดือน</h3>
          <Bars items={love.perMonth} />
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">บันทึกความรัก <span className="text-xs font-normal text-muted">แตะเพื่อแก้</span></h2>
        {love.log.length ? (
          <ul className="grid gap-2">
            {love.log.slice(0, logLimit).map((k) => {
              const e = entries[k], d = parseKey(k);
              const cd = cycleDayOf(model, d), ph = phaseOf(model, entries, k);
              const p = e.sexProtection ?? 'unsure';
              return (
                <li key={k}>
                  <button onClick={() => setOpen(k)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-card p-3 text-left">
                    <span className="grid w-11 shrink-0 text-center leading-tight"><b className="text-lg">{d.getDate()}</b><span className="text-[10px] text-muted">{THAI_MONTHS_SHORT[d.getMonth()]} {String(d.getFullYear() + 543).slice(2)}</span></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{THAI_WEEKDAYS[d.getDay()]}{cd ? ` · วันที่ ${cd} ของรอบ` : ''}</span>
                      <span className="block truncate text-xs text-muted">{[ph && PHASE_TH[ph], (e.note || '').trim()].filter(Boolean).join(' — ') || 'ไม่มีโน้ต'}</span>
                    </span>
                    <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold', p === 'protected' ? 'bg-ok-bg text-ok' : p === 'unprotected' ? 'bg-pill-bg text-pill-ink' : 'bg-line text-muted')}>{PROTECTION_TH[p]}</span>
                  </button>
                </li>
              );
            })}
            {love.log.length > logLimit && <li><button className="w-full py-2 text-sm font-semibold text-accent" onClick={() => setLogLimit(logLimit + 10)}>ดูเพิ่ม</button></li>}
          </ul>
        ) : <EmptyState title="ยังไม่มีบันทึก" />}
      </Card>
      <LogSheet dayKey={open} onClose={() => setOpen(null)} />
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
