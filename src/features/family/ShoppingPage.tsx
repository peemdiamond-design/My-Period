import { useState } from 'react';
import { Megaphone } from 'lucide-react';
import { Button, Card, cx, EmptyState, inputCls, PageHeader } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { familyRepo, useShopping } from './familyRepo';
import { FamilyGate } from './FamilyGate';
import type { FamilyPageCtx } from './useFamilyPage';

export function ShoppingPage() {
  return <FamilyGate>{(ctx) => <Shopping ctx={ctx} />}</FamilyGate>;
}

function Shopping({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, nameOf } = ctx;
  const toast = useToast();
  const items = useShopping(f.id);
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
      <PageHeader title="รายการซื้อของ" sub={`${open.length} อย่างที่ยังไม่ได้ซื้อ`} />
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <input className={inputCls} value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="นม 2 กล่อง, ไข่, น้ำยาล้างจาน" aria-label="ของที่ต้องซื้อ" />
        <Button type="submit" disabled={!text.trim()}>เพิ่ม</Button>
      </form>
      {open.length > 0 && (
        <Button variant="ghost" disabled={pinged} onClick={() => void ping()}><Megaphone size={18} aria-hidden /> ใครผ่านร้านบ้าง? ถามทั้งบ้าน</Button>
      )}
      {items.length === 0 && <EmptyState title="ยังไม่มีของที่ต้องซื้อ" body="ใครนึกได้ก็เพิ่ม ใครผ่านร้านก็กดว่าซื้อแล้ว ทุกคนเห็นทันที" />}
      {[...open, ...done].length > 0 && (
        <Card className="divide-y divide-line p-0">
          {[...open, ...done.slice(0, 15)].map((i) => (
            <div key={i.id} className="flex min-h-[52px] items-center gap-3 px-4 py-2">
              <label className="-m-2.5 grid shrink-0 place-items-center p-2.5"><input type="checkbox" aria-label={`ซื้อ${i.text}แล้ว`} className="h-6 w-6 accent-[var(--accent)]" checked={i.done}
                onChange={(e) => void familyRepo.setShopDone(f.id, i.id, uid, e.target.checked).catch(() => toast('บันทึกไม่สำเร็จ'))} /></label>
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
