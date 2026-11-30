import { addDays, diffDays, keyOf, parseKey } from '../../lib/dates';
import { LUTEAL, type CycleModel } from './model';
import type { ShareLevel } from './cycleRepo';

export type ShareSummary = {
  name: string;
  updatedAt: string;
  avgCycle: number;
  avgPeriod: number;
  lastStart: string | null;
  lastEnd: string | null;
  nextStarts: string[];
  fertile: { start: string; end: string; ovulation: string }[];
  /** Only with level 'calendar': logged period days from the last ~6 months. */
  periodDays?: string[];
};

/** The only cycle data a partner ever sees. Built from the model, never from raw entries. */
export function buildShareSummary(model: CycleModel, level: ShareLevel, name: string, now: Date): ShareSummary | null {
  if (level === 'none') return null;
  const lp = model.lastPeriod;
  const fertile = level === 'phase_fertile' || level === 'calendar'
    ? model.predictedStarts.slice(0, 2).map((st) => {
        const ov = addDays(st, -LUTEAL);
        return { start: keyOf(addDays(ov, -5)), end: keyOf(addDays(ov, 1)), ovulation: keyOf(ov) };
      })
    : [];
  return {
    name: name.slice(0, 24),
    updatedAt: now.toISOString(),
    avgCycle: model.avgCycle,
    avgPeriod: model.avgPeriod,
    lastStart: lp ? keyOf(lp.start) : null,
    lastEnd: lp ? keyOf(lp.end) : null,
    nextStarts: model.predictedStarts.slice(0, 3).map(keyOf),
    fertile,
    ...(level === 'calendar' ? { periodDays: recentPeriodDays(model, now) } : {}),
  };
}

const SHARE_WINDOW_DAYS = 183;
function recentPeriodDays(model: CycleModel, now: Date): string[] {
  const from = keyOf(addDays(now, -SHARE_WINDOW_DAYS));
  const out: string[] = [];
  for (const p of model.periods) {
    for (let d = p.start; d <= p.end; d = addDays(d, 1)) { const k = keyOf(d); if (k >= from) out.push(k); }
  }
  return out;
}

export type PartnerPhase = { phase: 'period' | 'pms' | 'normal' | 'late' | 'unknown'; dayOfPeriod?: number; daysUntil?: number; next?: string; fertileToday?: 'fertile' | 'ovulation' };

export function partnerPhase(s: ShareSummary, today: Date): PartnerPhase {
  const tk = keyOf(today);
  const w = s.fertile.find((f) => tk >= f.start && tk <= f.end);
  const fertileToday = w ? (tk === w.ovulation ? 'ovulation' : 'fertile') : undefined;
  if (!s.lastStart || !s.lastEnd) return { phase: 'unknown', fertileToday };
  const ls = parseKey(s.lastStart), le = parseKey(s.lastEnd);
  const onPeriod = (today >= ls && today <= le) || (diffDays(le, today) === 1 && diffDays(ls, today) < s.avgPeriod);
  if (onPeriod) return { phase: 'period', dayOfPeriod: diffDays(ls, today) + 1, fertileToday };
  const next = s.nextStarts.map(parseKey).find((d) => diffDays(today, d) >= -(s.avgPeriod - 1));
  if (!next) return { phase: 'unknown', fertileToday };
  const until = diffDays(today, next);
  if (until > 0) return { phase: until <= 5 ? 'pms' : 'normal', daysUntil: until, next: keyOf(next), fertileToday };
  return { phase: 'late', daysUntil: until, next: keyOf(next), fertileToday };
}

export const PARTNER_TIPS: Record<PartnerPhase['phase'], (name: string) => string[]> = {
  period: (n) => [`ชงเครื่องดื่มอุ่นๆ ให้ ${n}`, 'กระเป๋าน้ำร้อนช่วยเรื่องปวดท้องได้', 'ช่วยงานบ้านและเรื่องอาหารวันนี้', 'ใจเย็นและกอดบ่อยๆ'],
  pms: () => ['ช่วงนี้อาจอารมณ์อ่อนไหว ใจดีกับกันหน่อย', 'ซื้อผ้าอนามัยและขนมโปรดติดบ้านไว้', 'ชวนดูหนังสบายๆ ที่บ้าน'],
  normal: (n) => ['ช่วงนี้เหมาะกับไปเดตหรือเที่ยว', `ถาม ${n} ว่าวันนี้เป็นยังไงบ้าง`, 'เซอร์ไพรส์เล็กๆ ได้ผลเสมอ'],
  late: () => ['ประจำเดือนอาจมาได้ทุกวัน เตรียมของไว้ให้พร้อม', 'ความเครียดทำให้รอบเลื่อนได้ อย่ากดดันกัน'],
  unknown: () => ['ยังไม่มีข้อมูลรอบเดือนที่แชร์'],
};
