import { useEffect, useState } from 'react';
import { parseKey, THAI_MONTHS, THAI_WEEKDAYS } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { Button, Chip, inputCls, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { useCycle } from './CycleProvider';
import { cycleRepo } from './cycleRepo';
import { cycleDayOf, FLOW_TH, isEmptyEntry, MOODS, phaseOf, PHASE_TH, PROTECTION_TH, SYMPTOMS, type DayEntry, type Flow, type Protection } from './model';

export const longThai = (key: string) => {
  const d = parseKey(key);
  return `วัน${THAI_WEEKDAYS[d.getDay()]}ที่ ${d.getDate()} ${THAI_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`;
};

const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

export function LogSheet({ dayKey, onClose }: { dayKey: string | null; onClose: () => void }) {
  const { user } = useAuth();
  const { entries, model } = useCycle();
  const toast = useToast();
  const [d, setD] = useState<DayEntry & { moods: string[]; symptoms: string[] }>({ isPeriod: false, isSex: false, note: '', moods: [], symptoms: [] });

  useEffect(() => {
    if (!dayKey) return;
    const e = entries[dayKey];
    setD({ isPeriod: !!e?.isPeriod, flow: e?.flow ?? 'Medium', isSex: !!e?.isSex, sexProtection: e?.sexProtection, note: e?.note ?? '', moods: [...(e?.moods ?? [])], symptoms: [...(e?.symptoms ?? [])] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey]);

  if (!dayKey || !user) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const before = entries[dayKey] ?? null;
  const cd = cycleDayOf(model, parseKey(dayKey));
  const ph = phaseOf(model, entries, dayKey);
  const fertileWarn = d.isSex && d.sexProtection !== 'protected' && model.fertile.has(dayKey);

  async function save() {
    const entry: DayEntry = { isPeriod: d.isPeriod, isSex: d.isSex, note: d.note };
    if (d.isPeriod) entry.flow = d.flow ?? 'Medium';
    if (d.isSex && d.sexProtection) entry.sexProtection = d.sexProtection;
    if (d.moods.length) entry.moods = d.moods;
    if (d.symptoms.length) entry.symptoms = d.symptoms;
    const key = dayKey!;
    onClose();
    await cycleRepo.setDay(user!.uid, key, isEmptyEntry(entry) ? null : entry);
    toast(d.isPeriod && !before?.isPeriod ? 'บันทึกประจำเดือนแล้ว' : 'บันทึกแล้ว', () => cycleRepo.setDay(user!.uid, key, before));
  }
  async function clear() {
    const key = dayKey!;
    onClose();
    await cycleRepo.setDay(user!.uid, key, null);
    toast('ล้างข้อมูลวันนี้แล้ว', () => cycleRepo.setDay(user!.uid, key, before));
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={longThai(dayKey)}
      footer={<>
        {!isEmptyEntry(before ?? undefined) && <Button variant="danger" onClick={clear}>ล้าง</Button>}
        <span className="flex-1" />
        <Button variant="ghost" onClick={onClose}>ยกเลิก</Button>
        <Button onClick={save}>บันทึก</Button>
      </>}
    >
      <p className="-mt-3 text-sm text-muted">{[cd ? `วันที่ ${cd} ของรอบ` : '', ph ? PHASE_TH[ph] : ''].filter(Boolean).join(' · ') || 'ยังไม่มีบันทึก'}</p>

      <section className="grid gap-2">
        <Row label="ประจำเดือน" on={d.isPeriod} onToggle={() => setD({ ...d, isPeriod: !d.isPeriod })} />
        <div className="flex flex-wrap gap-2">
          {(Object.keys(FLOW_TH) as Flow[]).map((f) => (
            <Chip key={f} selected={d.isPeriod && d.flow === f} onClick={() => setD({ ...d, isPeriod: true, flow: f })}>{FLOW_TH[f]}</Chip>
          ))}
        </div>
      </section>

      <section className="grid gap-2">
        <Row label="มีเพศสัมพันธ์" on={d.isSex} onToggle={() => setD({ ...d, isSex: !d.isSex })} hint="เห็นเฉพาะคุณ" />
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PROTECTION_TH) as Protection[]).map((p) => (
            <Chip key={p} selected={d.isSex && d.sexProtection === p} onClick={() => setD({ ...d, isSex: true, sexProtection: d.sexProtection === p ? undefined : p })}>{PROTECTION_TH[p]}</Chip>
          ))}
        </div>
        {fertileWarn && <p className="rounded-xl bg-warn-bg p-3 text-sm text-warn">วันนี้อยู่ในช่วงเจริญพันธุ์ (ประมาณการ)</p>}
      </section>

      <section className="grid gap-2">
        <h4 className="font-semibold">อารมณ์</h4>
        <div className="flex flex-wrap gap-2">
          {MOODS.map(([id, em, l]) => <Chip key={id} selected={d.moods.includes(id)} onClick={() => setD({ ...d, moods: toggle(d.moods, id) })}>{em} {l}</Chip>)}
        </div>
      </section>

      <section className="grid gap-2">
        <h4 className="font-semibold">อาการ</h4>
        <div className="flex flex-wrap gap-2">
          {SYMPTOMS.map(([id, l]) => <Chip key={id} selected={d.symptoms.includes(id)} onClick={() => setD({ ...d, symptoms: toggle(d.symptoms, id) })}>{l}</Chip>)}
        </div>
      </section>

      <label className="grid gap-2">
        <span className="font-semibold">โน้ต</span>
        <textarea className={`${inputCls} min-h-[88px] py-2`} value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} placeholder="วันนี้รู้สึกยังไงบ้าง" />
      </label>
    </Sheet>
  );
}

export function Switch({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onToggle} className="group -my-2 grid min-h-[44px] shrink-0 place-items-center">
      <span className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${on ? 'bg-accent' : 'bg-[color-mix(in_srgb,var(--muted)_40%,transparent)]'}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] duration-200 ease-out ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

function Row({ label, on, onToggle, hint }: { label: string; on: boolean; onToggle: () => void; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div><h4 className="font-semibold">{label}</h4>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
      <Switch on={on} onToggle={onToggle} label={label} />
    </div>
  );
}
