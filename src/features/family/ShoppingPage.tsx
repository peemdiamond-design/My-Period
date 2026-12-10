import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Clock, Megaphone, Minus, PackageOpen, Plus, ShoppingCart } from 'lucide-react';
import { addDaysKey, keyOf, today } from '../../lib/dates';
import { Button, Card, cx, EmptyState, inputCls, PageHeader, Pill, Section } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { familyRepo, usePantry, useShopping, type PantryDraft } from './familyRepo';
import { FamilyGate } from './FamilyGate';
import type { ShopItem } from './model';
import { CAT_TH, CATS, expiryState, expiryText, isLow, parseShopText, PLACE_TH, PLACES, presetFor, sameName, sortPantry, type PantryItem } from './pantry';
import { PantrySheet, type PantrySheetMode } from './PantrySheet';
import type { FamilyPageCtx } from './useFamilyPage';

export function ShoppingPage() {
  return <FamilyGate>{(ctx) => <Shopping ctx={ctx} />}</FamilyGate>;
}

type Tab = 'list' | 'pantry';
type SheetState = { mode: PantrySheetMode; initial: PantryDraft; id?: string } | null;
const blank: PantryDraft = { name: '', qty: 1, unit: '', place: 'fridge', cat: 'food', low: 0 };

function Shopping({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid } = ctx;
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'pantry' ? 'pantry' : 'list';
  const items = useShopping(f.id);
  const pantry = usePantry(f.id);
  const [sheet, setSheet] = useState<SheetState>(null);
  const open = items.filter((i) => !i.done);
  const tk = keyOf(today());
  const alerts = pantry.filter((p) => ['expired', 'soon'].includes(expiryState(p, tk))).length;

  /** Bought it: tick it off, then offer to put it away with quantity and expiry. */
  const bought = (i: ShopItem) => {
    void familyRepo.setShopDone(f.id, i.id, uid, true).catch(() => toast('บันทึกไม่สำเร็จ'));
    const parsed = parseShopText(i.text);
    const cur = pantry.find((p) => sameName(p.name, parsed.name));
    const preset = presetFor(cur?.name ?? parsed.name);
    const expiry = preset?.days ? addDaysKey(tk, preset.days) : undefined;
    const base: PantryDraft = cur
      ? { name: cur.name, qty: parsed.qty, unit: cur.unit, place: cur.place, cat: cur.cat, low: cur.low, expiry }
      : { name: parsed.name, qty: parsed.qty, unit: parsed.unit ?? preset?.unit ?? '', place: preset?.place ?? 'pantry', cat: preset?.cat ?? 'other', low: preset?.low ?? 0, expiry };
    setSheet({ mode: 'stock', initial: base });
  };

  const save = async (d: PantryDraft) => {
    try {
      if (sheet?.mode === 'edit' && sheet.id) await familyRepo.editPantry(f.id, sheet.id, uid, d);
      else if (sheet?.mode === 'stock') { await familyRepo.stockUp(f.id, uid, pantry, d); toast(`เก็บ${d.name}เข้าบ้านแล้ว`); }
      else { await familyRepo.stockUp(f.id, uid, pantry, d); toast(`เพิ่ม${d.name}แล้ว`); }
      setSheet(null);
    } catch { toast('บันทึกไม่สำเร็จ'); }
  };

  const setTab = (t: Tab) => setParams(t === 'pantry' ? { tab: 'pantry' } : {}, { replace: true });

  return (
    <>
      <PageHeader title={tab === 'list' ? 'รายการซื้อของ' : 'ของในบ้าน'}
        sub={tab === 'list' ? `${open.length} อย่างที่ยังไม่ได้ซื้อ` : `${pantry.filter((p) => p.qty > 0).length} อย่างในบ้าน`}
        right={tab === 'pantry' ? <Button className="px-3" onClick={() => setSheet({ mode: 'add', initial: blank })}><Plus size={18} aria-hidden /> เพิ่ม</Button> : undefined} />

      <div role="tablist" aria-label="ซื้อของหรือของในบ้าน" className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-card p-1">
        {([['list', 'ต้องซื้อ', open.length], ['pantry', 'ของในบ้าน', alerts]] as const).map(([t, th, n]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={cx('tap relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-sm font-bold', tab === t ? 'bg-accent text-on-accent' : 'text-muted')}>
            {t === 'list' ? <ShoppingCart size={16} aria-hidden /> : <PackageOpen size={16} aria-hidden />} {th}
            {n > 0 && <span className={cx('grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px]', tab === t ? 'bg-white/25' : t === 'pantry' ? 'bg-warn-bg text-warn' : 'bg-pill-bg text-pill-ink')}
              aria-label={t === 'pantry' ? `${n} อย่างใกล้หมดอายุ` : `${n} อย่าง`}>{n}</span>}
          </button>
        ))}
      </div>

      {tab === 'list'
        ? <ShopList ctx={ctx} items={items} onBought={bought} />
        : <Pantry ctx={ctx} pantry={pantry} openShop={open} onEdit={(p) => setSheet({ mode: 'edit', id: p.id, initial: { name: p.name, qty: p.qty, unit: p.unit, place: p.place, cat: p.cat, expiry: p.expiry, low: p.low } })} />}

      <PantrySheet open={!!sheet} mode={sheet?.mode ?? 'add'} initial={sheet?.initial ?? blank} onClose={() => setSheet(null)} onSave={save}
        onDelete={sheet?.mode === 'edit' && sheet.id && ctx.manager ? () => { const id = sheet.id!; setSheet(null); void familyRepo.removePantry(f.id, id).then(() => toast('ลบแล้ว')).catch(() => toast('ลบไม่สำเร็จ')); } : undefined} />
    </>
  );
}

function ShopList({ ctx, items, onBought }: { ctx: FamilyPageCtx; items: ShopItem[]; onBought: (i: ShopItem) => void }) {
  const { f, uid, nameOf } = ctx;
  const toast = useToast();
  const [text, setText] = useState('');
  const [pinged, setPinged] = useState(false);
  const open = items.filter((i) => !i.done).sort((a, b) => b.createdAt - a.createdAt);
  const done = items.filter((i) => i.done).sort((a, b) => b.createdAt - a.createdAt);

  const add = async () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    try { await familyRepo.addShop(f.id, uid, t); } catch { toast('เพิ่มไม่สำเร็จ'); setText(t); }
  };
  const ping = async () => {
    try { await familyRepo.pingShop(f.id, uid); setPinged(true); toast('ส่งถึงทุกคนในบ้านแล้ว'); } catch { toast('ส่งไม่สำเร็จ'); }
  };

  return (
    <>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <input className={inputCls} value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="นม 2 กล่อง, ไข่, น้ำยาล้างจาน" aria-label="ของที่ต้องซื้อ" />
        <Button type="submit" disabled={!text.trim()}>เพิ่ม</Button>
      </form>
      {open.length > 0 && (
        <Button variant="ghost" disabled={pinged} onClick={() => void ping()}><Megaphone size={18} aria-hidden /> ใครผ่านร้านบ้าง? ถามทั้งบ้าน</Button>
      )}
      {items.length === 0 && <EmptyState icon={ShoppingCart} title="ยังไม่มีของที่ต้องซื้อ" body="ใครนึกได้ก็เพิ่ม ใครผ่านร้านก็กดว่าซื้อแล้ว ทุกคนเห็นทันที" />}
      {items.length > 0 && (
        <Card className="divide-y divide-line p-0">
          {[...open, ...done.slice(0, 15)].map((i) => (
            <div key={i.id} className="flex min-h-[52px] items-center gap-3 px-4 py-2">
              <label className="-m-2.5 grid shrink-0 place-items-center p-2.5"><input type="checkbox" aria-label={`ซื้อ${i.text}แล้ว`} className="h-6 w-6 accent-[var(--accent)]" checked={i.done}
                onChange={(e) => { if (e.target.checked) onBought(i); else void familyRepo.setShopDone(f.id, i.id, uid, false).catch(() => toast('บันทึกไม่สำเร็จ')); }} /></label>
              <div className="min-w-0 flex-1">
                <p className={cx('font-semibold', i.done && 'text-muted line-through')}>{i.text}</p>
                <p className="text-xs text-muted">{i.done && i.doneBy ? `${nameOf(i.doneBy)}ซื้อแล้ว` : `เพิ่มโดย ${nameOf(i.by)}`}</p>
              </div>
              {i.done && <button type="button" className="-mx-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-xs text-muted underline underline-offset-2" onClick={() => void familyRepo.removeShop(f.id, i.id).catch(() => {})}>ลบ</button>}
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

type Filter = 'all' | 'expiring' | 'low';
type GroupBy = 'cat' | 'place';
const GROUP_KEY = 'ff_pantry_group';
const readGroup = (): GroupBy => { try { return localStorage.getItem(GROUP_KEY) === 'place' ? 'place' : 'cat'; } catch { return 'cat'; } };

function Pantry({ ctx, pantry, openShop, onEdit }: { ctx: FamilyPageCtx; pantry: PantryItem[]; openShop: ShopItem[]; onEdit: (p: PantryItem) => void }) {
  const { f, uid, manager } = ctx;
  const toast = useToast();
  const tk = keyOf(today());
  const [filter, setFilter] = useState<Filter>('all');
  const [group, setGroupState] = useState<GroupBy>(readGroup);
  const setGroup = (g: GroupBy) => { setGroupState(g); try { localStorage.setItem(GROUP_KEY, g); } catch { /* private mode */ } };
  const expiring = pantry.filter((p) => ['expired', 'soon'].includes(expiryState(p, tk)));
  const low = pantry.filter(isLow);
  const shown = filter === 'expiring' ? expiring : filter === 'low' ? low : pantry;
  const sorted = sortPantry(shown, tk);

  const bump = async (p: PantryItem, delta: number) => {
    try {
      await familyRepo.bumpPantry(f.id, p, uid, delta);
      const next = Math.max(0, p.qty + delta);
      if (delta < 0 && p.low > 0 && next <= p.low && await familyRepo.addToListIfMissing(f.id, uid, p.name, openShop)) toast(`${p.name}ใกล้หมด เพิ่มลงรายการซื้อแล้ว`);
    } catch { toast('บันทึกไม่สำเร็จ'); }
  };

  if (!pantry.length) {
    return <EmptyState icon={PackageOpen} title="ยังไม่มีของในบ้าน" body="เพิ่มเอง หรือติ๊กซื้อแล้วในรายการซื้อของ แอปจะถามให้เก็บเข้าบ้าน แล้วเตือนก่อนหมดอายุ" />;
  }

  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="กรอง">
        {([['all', `ทั้งหมด ${pantry.length}`, null], ['expiring', `ใกล้หมดอายุ ${expiring.length}`, Clock], ['low', `ใกล้หมด ${low.length}`, AlertTriangle]] as const).map(([k, th, Icon]) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
            className={cx('tap flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold', filter === k ? 'border-accent bg-pill-bg text-pill-ink' : 'border-line bg-card text-ink')}>
            {Icon && <Icon size={15} aria-hidden />} {th}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-sm text-muted">จัดกลุ่มตาม</span>
        <div role="group" aria-label="จัดกลุ่มตาม" className="flex gap-1 rounded-xl border border-line bg-card p-1">
          {([['cat', 'หมวด'], ['place', 'ที่เก็บ']] as const).map(([g, th]) => (
            <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}
              className={cx('tap min-h-[44px] rounded-lg px-4 text-sm font-semibold', group === g ? 'bg-pill-bg text-pill-ink' : 'text-muted')}>{th}</button>
          ))}
        </div>
      </div>

      {!sorted.length && <Card className="text-center text-sm text-muted">{filter === 'expiring' ? 'ไม่มีของใกล้หมดอายุ' : 'ไม่มีของใกล้หมด'}</Card>}

      {(group === 'cat' ? CATS : PLACES).map((k) => {
        const list = sorted.filter((p) => (group === 'cat' ? p.cat : p.place) === k);
        if (!list.length) return null;
        const title = group === 'cat' ? CAT_TH[k as keyof typeof CAT_TH] : PLACE_TH[k as keyof typeof PLACE_TH];
        return (
          <Section key={k} title={`${title} · ${list.length}`}>
            <Card className="divide-y divide-line p-0">
              {list.map((p) => <PantryRow key={p.id} p={p} tk={tk} canEdit={manager} sub={group === 'cat' ? PLACE_TH[p.place] : CAT_TH[p.cat]} onEdit={() => onEdit(p)} onBump={(d) => void bump(p, d)} />)}
            </Card>
          </Section>
        );
      })}
    </>
  );
}

function PantryRow({ p, tk, canEdit, sub, onEdit, onBump }: { p: PantryItem; tk: string; canEdit: boolean; sub: string; onEdit: () => void; onBump: (d: number) => void }) {
  const st = expiryState(p, tk);
  const out = p.qty <= 0;
  const Body = (
    <>
      <p className={cx('truncate font-semibold', out && 'text-muted')}>{p.name}</p>
      <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <span>{sub}</span>
        {p.expiry && p.qty > 0 && <Pill tone={st === 'expired' ? 'danger' : st === 'soon' ? 'warn' : 'muted'}>{expiryText(p.expiry, tk)}</Pill>}
        {out ? <Pill tone="muted">หมดแล้ว</Pill> : isLow(p) && <Pill tone="warn">ใกล้หมด</Pill>}
      </p>
    </>
  );
  return (
    <div className="flex min-h-[64px] items-center gap-2 py-2 pl-4 pr-2">
      {canEdit
        ? <button type="button" className="min-h-[44px] min-w-0 flex-1 text-left" onClick={onEdit} aria-label={`แก้ไข${p.name}`}>{Body}</button>
        : <div className="min-w-0 flex-1">{Body}</div>}
      <div className="flex shrink-0 items-center">
        <button type="button" aria-label={`ใช้${p.name}ไป 1`} disabled={out} onClick={() => onBump(-1)}
          className="tap grid h-11 w-11 place-items-center rounded-full text-muted disabled:opacity-30"><Minus size={18} aria-hidden /></button>
        <span className="min-w-[3.5rem] text-center text-sm font-bold tabular-nums" aria-live="polite">{p.qty}<span className="ml-0.5 text-xs font-normal text-muted">{p.unit}</span></span>
        <button type="button" aria-label={`เพิ่ม${p.name} 1`} onClick={() => onBump(1)}
          className="tap grid h-11 w-11 place-items-center rounded-full text-accent"><Plus size={18} aria-hidden /></button>
      </div>
    </div>
  );
}
