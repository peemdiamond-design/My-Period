import { addDays, diffDays, isDateKey, keyOf, parseKey } from '../../lib/dates';

export type Flow = 'Light' | 'Medium' | 'Heavy';
export type Protection = 'protected' | 'unprotected' | 'unsure';
export type DayEntry = {
  isPeriod: boolean;
  flow?: Flow;
  isSex: boolean;
  sexProtection?: Protection;
  moods?: string[];
  symptoms?: string[];
  note: string;
};
export type Entries = Record<string, DayEntry>;
export type CycleDefaults = { cycleLength: number; periodLength: number };

export type Period = { start: Date; end: Date; length: number };
export type Cycle = { start: Date; length: number; periodLength: number; valid: boolean };
export type CycleModel = {
  periods: Period[];
  cycles: Cycle[];
  avgCycle: number;
  avgPeriod: number;
  variability: number | null;
  lastPeriod: Period | null;
  nextStart: Date | null;
  predictedStarts: Date[];
  predicted: Set<string>;
  fertile: Set<string>;
  ovulation: Set<string>;
  cycleDay: number | null;
  daysUntil: number | null;
};

export const LUTEAL = 14;
const PREDICT_CYCLES = 12;
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const stdev = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))); };

export function isEmptyEntry(e?: DayEntry): boolean {
  return !e || (!e.isPeriod && !e.isSex && !(e.note || '').trim() && !(e.moods || []).length && !(e.symptoms || []).length);
}

export function computeModel(entries: Entries, today: Date, defaults: CycleDefaults): CycleModel {
  const keys = Object.keys(entries).filter(isDateKey).sort();
  const periods: Period[] = [];
  for (const k of keys) {
    if (!entries[k]?.isPeriod) continue;
    const d = parseKey(k);
    const last = periods[periods.length - 1];
    if (last && diffDays(last.end, d) <= 2) last.end = d;
    else periods.push({ start: d, end: d, length: 1 });
  }
  periods.forEach((p) => { p.length = diffDays(p.start, p.end) + 1; });

  const cycles: Cycle[] = [];
  for (let i = 0; i < periods.length - 1; i++) {
    const length = diffDays(periods[i].start, periods[i + 1].start);
    cycles.push({ start: periods[i].start, length, periodLength: periods[i].length, valid: length >= 18 && length <= 60 });
  }
  const recentValid = cycles.filter((c) => c.valid).slice(-6).map((c) => c.length);
  const avgCycle = recentValid.length ? Math.round(mean(recentValid)) : defaults.cycleLength;

  const lastPeriod = periods[periods.length - 1] ?? null;
  const finished = periods.filter((p, i) => i < periods.length - 1 || diffDays(p.end, today) > 1);
  const pl = finished.slice(-6).map((p) => p.length);
  const avgPeriod = pl.length ? Math.round(mean(pl)) : defaults.periodLength;
  const variability = recentValid.length >= 3 ? stdev(recentValid) : null;

  const predicted = new Set<string>();
  const fertile = new Set<string>();
  const ovulation = new Set<string>();
  const predictedStarts: Date[] = [];
  if (lastPeriod) {
    let s = addDays(lastPeriod.start, avgCycle);
    for (let i = 0; i < PREDICT_CYCLES; i++) { predictedStarts.push(s); s = addDays(s, avgCycle); }
    for (const p of predictedStarts) for (let j = 0; j < avgPeriod; j++) {
      const d = addDays(p, j);
      if (d >= today) predicted.add(keyOf(d));
    }
    for (const st of [...periods.slice(1).map((p) => p.start), ...predictedStarts]) {
      const ov = addDays(st, -LUTEAL);
      ovulation.add(keyOf(ov));
      for (let j = -5; j <= 1; j++) fertile.add(keyOf(addDays(ov, j)));
    }
  }
  for (const k of keys) if (entries[k]?.isPeriod) { fertile.delete(k); ovulation.delete(k); predicted.delete(k); }

  const nextStart = predictedStarts[0] ?? null;
  return {
    periods, cycles, avgCycle, avgPeriod, variability, lastPeriod, nextStart, predictedStarts,
    predicted, fertile, ovulation,
    cycleDay: lastPeriod ? diffDays(lastPeriod.start, today) + 1 : null,
    daysUntil: nextStart ? diffDays(today, nextStart) : null,
  };
}

export type Phase = '' | 'period' | 'ovulation' | 'fertile' | 'predicted';
export function phaseOf(model: CycleModel, entries: Entries, key: string): Phase {
  if (entries[key]?.isPeriod) return 'period';
  if (model.ovulation.has(key)) return 'ovulation';
  if (model.fertile.has(key)) return 'fertile';
  if (model.predicted.has(key)) return 'predicted';
  return '';
}

export function cycleDayOf(model: CycleModel, date: Date): number | null {
  let best: Date | null = null;
  for (const p of model.periods) { if (p.start <= date) best = p.start; else break; }
  if (!best) return null;
  const n = diffDays(best, date) + 1;
  return n <= 60 ? n : null;
}

export const PHASE_TH: Record<Exclude<Phase, ''>, string> = {
  period: 'ประจำเดือน', ovulation: 'วันตกไข่ (ประมาณ)', fertile: 'ช่วงเจริญพันธุ์', predicted: 'คาดว่าประจำเดือนมา',
};
export const FLOW_TH: Record<Flow, string> = { Light: 'น้อย', Medium: 'ปานกลาง', Heavy: 'มาก' };
export const PROTECTION_TH: Record<Protection, string> = { protected: 'ป้องกัน', unprotected: 'ไม่ป้องกัน', unsure: 'ไม่แน่ใจ' };
export const MOODS: [string, string, string][] = [['happy', '😊', 'มีความสุข'], ['calm', '😌', 'สบายใจ'], ['sensitive', '🥺', 'อ่อนไหว'], ['irritable', '😤', 'หงุดหงิด'], ['sad', '😢', 'เศร้า'], ['tired', '😴', 'เหนื่อย']];
export const SYMPTOMS: [string, string][] = [['cramps', 'ปวดท้อง'], ['headache', 'ปวดหัว'], ['bloating', 'ท้องอืด'], ['acne', 'สิว'], ['tender', 'เจ็บหน้าอก'], ['backache', 'ปวดหลัง'], ['cravings', 'อยากของหวาน'], ['fatigue', 'อ่อนเพลีย']];
