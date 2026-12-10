import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { addDaysKey, today, keyOf } from '../../lib/dates';
import { Button, Chip, Field, inputCls, Sheet } from '../../ui/primitives';
import type { PantryDraft } from './familyRepo';
import { CAT_TH, CATS, MAX_QTY, NAME_MAX, PLACE_TH, PLACES, presetFor, UNIT_MAX } from './pantry';

export type PantrySheetMode = 'add' | 'edit' | 'stock';

const QUICK = [{ th: '3 วัน', d: 3 }, { th: '1 สัปดาห์', d: 7 }, { th: '2 สัปดาห์', d: 14 }, { th: '1 เดือน', d: 30 }];

/**
 * Add or edit something in the house, or put away what was just bought (mode "stock").
 * In add/stock mode, typing a known name (ไข่, นม, ทิชชู่…) fills in unit, place, shelf life and low level
 * until the person changes those themselves.
 */
export function PantrySheet({ open, mode, initial, onClose, onSave, onDelete }: {
  open: boolean; mode: PantrySheetMode; initial: PantryDraft; onClose: () => void;
  onSave: (d: PantryDraft) => Promise<void>; onDelete?: () => void;
}) {
  const tk = keyOf(today());
  const [d, setD] = useState<PantryDraft>(initial);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setD(initial); setTouched(mode === 'edit'); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const setName = (name: string) => {
    const p = !touched ? presetFor(name) : null;
    setD((x) => ({ ...x, name, ...(p ? { unit: x.unit && mode === 'stock' ? x.unit : p.unit, place: p.place, cat: p.cat, low: p.low, expiry: p.days ? addDaysKey(tk, p.days) : undefined } : {}) }));
  };
  const set = (patch: Partial<PantryDraft>) => { setTouched(true); setD((x) => ({ ...x, ...patch })); };
  const save = async () => { setBusy(true); try { await onSave(d); } finally { setBusy(false); } };
  const title = mode === 'edit' ? 'แก้ไขของในบ้าน' : mode === 'stock' ? 'เก็บเข้าของในบ้าน?' : 'เพิ่มของในบ้าน';

  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={<>
        {mode === 'stock' && <Button variant="ghost" className="flex-1" onClick={onClose}>ไม่ต้อง</Button>}
        {mode === 'edit' && onDelete && <Button variant="danger" onClick={onDelete}>ลบ</Button>}
        <Button className="flex-1" disabled={!d.name.trim() || busy} onClick={() => void save()}>{mode === 'stock' ? 'เก็บเข้าบ้าน' : 'บันทึก'}</Button>
      </>}>
      {mode === 'stock' && <p className="text-sm text-muted">ซื้อแล้ว ใส่จำนวนกับวันหมดอายุไว้ แอปจะเตือนก่อนของหมดอายุ และเพิ่มลงรายการซื้อให้เองตอนใกล้หมด</p>}
      <Field label="ชื่อ"><input className={inputCls} value={d.name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="นมจืด, ไข่ไก่, ทิชชู่" /></Field>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <div className="grid min-w-0 gap-1.5 text-sm">
          <span className="font-semibold">จำนวน</span>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="ลดจำนวน" className="tap grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-card" onClick={() => set({ qty: Math.max(0, d.qty - 1) })}><Minus size={18} aria-hidden /></button>
            <input className={`${inputCls} px-1 text-center`} inputMode="numeric" value={d.qty} aria-label="จำนวน"
              onChange={(e) => set({ qty: Math.min(MAX_QTY, Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0)) })} />
            <button type="button" aria-label="เพิ่มจำนวน" className="tap grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-card" onClick={() => set({ qty: Math.min(MAX_QTY, d.qty + 1) })}><Plus size={18} aria-hidden /></button>
          </div>
        </div>
        <Field label="หน่วย"><input className={inputCls} value={d.unit} maxLength={UNIT_MAX} onChange={(e) => set({ unit: e.target.value })} placeholder="กล่อง" /></Field>
      </div>

      <div className="grid gap-1.5">
        <span className="text-sm font-semibold">หมวด</span>
        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => <Chip key={c} selected={d.cat === c} onClick={() => set({ cat: c })}>{CAT_TH[c]}</Chip>)}
        </div>
      </div>

      <div className="grid gap-1.5">
        <span className="text-sm font-semibold">เก็บที่ไหน</span>
        <div className="flex flex-wrap gap-2">
          {PLACES.map((p) => <Chip key={p} selected={d.place === p} onClick={() => set({ place: p })}>{PLACE_TH[p]}</Chip>)}
        </div>
      </div>

      <div className="grid gap-1.5">
        <span className="text-sm font-semibold">หมดอายุ</span>
        <div className="flex flex-wrap gap-2">
          {QUICK.map((q) => <Chip key={q.d} selected={d.expiry === addDaysKey(tk, q.d)} onClick={() => set({ expiry: addDaysKey(tk, q.d) })}>{q.th}</Chip>)}
          <Chip selected={!d.expiry} onClick={() => set({ expiry: undefined })}>ไม่มี</Chip>
        </div>
        <input type="date" className={inputCls} value={d.expiry ?? ''} min={addDaysKey(tk, -365)} aria-label="วันหมดอายุ" onChange={(e) => set({ expiry: e.target.value || undefined })} />
      </div>

      <div className="grid gap-1.5 text-sm">
        <span className="font-semibold">เตือนให้ซื้อเมื่อเหลือ</span>
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 5].map((n) => <Chip key={n} selected={d.low === n} onClick={() => set({ low: n })}>{n === 0 ? 'ไม่ต้อง' : `≤ ${n}`}</Chip>)}
        </div>
        <span className="text-xs text-muted">{d.low > 0 ? `เหลือ ${d.low} ${d.unit || 'ชิ้น'} หรือน้อยกว่า จะเพิ่มลงรายการซื้อของให้เอง` : 'ไม่เพิ่มลงรายการซื้อของเอง'}</span>
      </div>
    </Sheet>
  );
}
