import { keyOf, shortThai, today } from '../../lib/dates';
import { Card, HeroCard } from '../../ui/primitives';
import { useCycle } from './CycleProvider';
import { diffDays } from '../../lib/dates';

/** Own-cycle hero card (Home + Cycle page). */
/** `soft` is the quieter Home variant, so the days-together card stays the hero there. */
export function CycleStatusCard({ onLog, soft = false }: { onLog?: () => void; soft?: boolean }) {
  const { model, entries } = useCycle();
  const t = today(), tk = keyOf(t);
  let eyebrow = '', headline = '', sub = '';
  if (!model.lastPeriod) {
    eyebrow = 'เริ่มต้น';
    headline = 'บันทึกประจำเดือนครั้งล่าสุด';
    sub = 'แล้วแอปจะคาดการณ์รอบถัดไปให้';
  } else if (entries[tk]?.isPeriod) {
    eyebrow = `วันที่ ${model.cycleDay} ของรอบ`;
    headline = `ประจำเดือนวันที่ ${diffDays(model.lastPeriod.start, t) + 1}`;
    sub = 'พักผ่อนเยอะๆ ดื่มน้ำอุ่น';
  } else if ((model.daysUntil ?? 0) > 0) {
    eyebrow = `วันที่ ${model.cycleDay} ของรอบ`;
    headline = `ประจำเดือนจะมาในอีก ${model.daysUntil} วัน`;
    sub = `คาดว่า ${shortThai(keyOf(model.nextStart!))}`;
  } else if (model.daysUntil === 0) {
    eyebrow = `วันที่ ${model.cycleDay} ของรอบ`;
    headline = 'คาดว่าประจำเดือนมาวันนี้';
    sub = 'กด "บันทึกวันนี้" เมื่อมา';
  } else {
    eyebrow = 'ช้ากว่าที่คาด';
    headline = `ช้ากว่ากำหนด ${-(model.daysUntil ?? 0)} วัน`;
    sub = 'รอบเดือนเลื่อนได้จากความเครียดหรือการพักผ่อน';
  }
  const tag = model.ovulation.has(tk) ? 'วันตกไข่ (ประมาณ)' : model.fertile.has(tk) ? 'ช่วงเจริญพันธุ์' : '';
  if (soft) {
    return (
      <Card className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted">{eyebrow}{tag && ` · ${tag}`}</p>
          <p className="text-lg font-bold leading-tight text-accent">{headline}</p>
          <p className="text-sm text-muted">{sub}</p>
        </div>
        {onLog && <button onClick={onLog} className="shrink-0 rounded-xl bg-pill-bg px-3 py-2 text-sm font-bold text-pill-ink">{entries[tk] ? 'แก้ไขวันนี้' : 'บันทึกวันนี้'}</button>}
      </Card>
    );
  }
  return (
    <HeroCard className="grid gap-1">
      <p className="text-xs opacity-90">{eyebrow}{tag && ` · ${tag}`}</p>
      <p className="text-2xl font-bold leading-tight">{headline}</p>
      <p className="text-sm opacity-95">{sub}</p>
      {onLog && <button onClick={onLog} className="mt-2 w-max rounded-xl bg-white/25 px-3 py-2 text-sm font-bold backdrop-blur">{entries[tk] ? 'แก้ไขวันนี้' : 'บันทึกวันนี้'}</button>}
    </HeroCard>
  );
}
