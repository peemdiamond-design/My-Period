import { useState } from 'react';
import { keyOf, today } from '../../lib/dates';
import { Button, Card, Chip, cx, EmptyState, Field, inputCls, PageHeader, Pill, Section, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { familyRepo, useChores } from './familyRepo';
import { FamilyGate } from './FamilyGate';
import { choreFor, isDone, ROTATE_TH, weekTally, type Chore, type Rotate } from './model';
import type { FamilyPageCtx } from './useFamilyPage';

export function ChoresPage() {
  return <FamilyGate>{(ctx) => <Chores ctx={ctx} />}</FamilyGate>;
}

type Draft = { id?: string; title: string; assignees: string[]; rotate: Rotate };

function Chores({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, manager, nameOf } = ctx;
  const toast = useToast();
  const chores = useChores(f.id);
  const tk = keyOf(today());
  const [draft, setDraft] = useState<Draft | null>(null);
  const tally = weekTally(chores, tk);
  const sorted = [...chores].sort((a, b) => Number(isDone(a, tk)) - Number(isDone(b, tk)) || a.title.localeCompare(b.title, 'th'));

  const tick = (c: Chore, done: boolean) => void familyRepo.tickChore(f.id, c.id, tk, uid, done).catch(() => toast('บันทึกไม่สำเร็จ'));
  const save = async () => {
    if (!draft || !draft.title.trim() || !draft.assignees.length) { toast('ใส่ชื่องานและเลือกคนทำอย่างน้อย 1 คน'); return; }
    const c = { title: draft.title.trim().slice(0, 60), assignees: draft.assignees, rotate: draft.rotate, startKey: tk };
    try {
      if (draft.id) await familyRepo.updateChore(f.id, draft.id, c); else await familyRepo.addChore(f.id, uid, c);
      setDraft(null);
    } catch { toast('บันทึกไม่สำเร็จ'); }
  };
  const toggleWho = (m: string) => draft && setDraft({ ...draft, assignees: draft.assignees.includes(m) ? draft.assignees.filter((x) => x !== m) : [...draft.assignees, m] });

  return (
    <>
      <PageHeader title="งานบ้าน" sub="วันนี้ใครทำอะไร" right={manager ? <Button onClick={() => setDraft({ title: '', assignees: [uid], rotate: 'none' })}>+ งาน</Button> : undefined} />
      {sorted.length ? (
        <Card className="divide-y divide-line p-0">
          {sorted.map((c) => {
            const who = choreFor(c, tk), done = isDone(c, tk);
            return (
              <div key={c.id} className="flex min-h-[56px] items-center gap-3 px-4 py-2">
                <label className="-m-2.5 grid shrink-0 place-items-center p-2.5"><input type="checkbox" aria-label={`ทำ${c.title}แล้ว`} className="h-6 w-6 accent-[var(--accent)]" checked={done}
                  disabled={done && c.doneLog[tk] !== uid && !manager} onChange={(e) => tick(c, e.target.checked)} /></label>
                <button type="button" className="min-h-[44px] min-w-0 flex-1 text-left" onClick={() => manager && setDraft({ id: c.id, title: c.title, assignees: c.assignees, rotate: c.rotate })}>
                  <p className={cx('font-semibold', done && 'text-muted line-through')}>{c.title}</p>
                  <p className="text-xs text-muted">{who.map(nameOf).join(', ')} · {ROTATE_TH[c.rotate]}{done ? ` · ${nameOf(c.doneLog[tk])}ทำแล้ว` : ''}</p>
                </button>
                {who.includes(uid) && !done && <Pill>ของฉัน</Pill>}
              </div>
            );
          })}
        </Card>
      ) : <EmptyState title="ยังไม่มีงานบ้าน" body={manager ? 'เพิ่มงาน เช่น ล้างจาน ทิ้งขยะ รดน้ำต้นไม้ ให้หมุนเวียนกันทำได้' : 'รอผู้ใหญ่ในบ้านเพิ่มงานนะ'} />}

      <Section title="7 วันที่ผ่านมา ใครทำไปกี่งาน">
        <Card className="grid gap-2">
          {f.members.map((m) => {
            const n = tally[m] ?? 0, max = Math.max(1, ...Object.values(tally));
            return (
              <div key={m} className="grid grid-cols-[5rem_1fr_2rem] items-center gap-2 text-sm">
                <span className="truncate">{nameOf(m)}</span>
                <span className="h-2.5 rounded-full bg-line"><span className="block h-full rounded-full bg-accent" style={{ width: `${(n / max) * 100}%` }} /></span>
                <span className="text-right font-bold">{n}</span>
              </div>
            );
          })}
        </Card>
      </Section>

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'แก้งาน' : 'งานใหม่'} footer={
        <div className="grid gap-2">
          <Button className="w-full" onClick={() => void save()}>บันทึก</Button>
          {draft?.id && <Button variant="danger" className="w-full" onClick={() => { void familyRepo.removeChore(f.id, draft.id!).catch(() => toast('ลบไม่สำเร็จ')); setDraft(null); }}>ลบงานนี้</Button>}
        </div>}>
        {draft && (
          <div className="grid gap-3">
            <Field label="งาน"><input className={inputCls} value={draft.title} maxLength={60} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="ล้างจาน" /></Field>
            <Field label="ใครทำ" hint={draft.rotate === 'none' ? 'ทุกคนที่เลือกทำด้วยกัน' : 'หมุนตามลำดับที่เลือก เริ่มจากวันนี้'}>
              <div className="flex flex-wrap gap-2">{f.members.map((m) => <Chip key={m} selected={draft.assignees.includes(m)} onClick={() => toggleWho(m)}>{nameOf(m)}{draft.rotate !== 'none' && draft.assignees.includes(m) ? ` (${draft.assignees.indexOf(m) + 1})` : ''}</Chip>)}</div>
            </Field>
            <Field label="หมุนเวียน">
              <div className="flex flex-wrap gap-2">{(['none', 'daily', 'weekly'] as Rotate[]).map((r) => <Chip key={r} selected={draft.rotate === r} onClick={() => setDraft({ ...draft, rotate: r })}>{ROTATE_TH[r]}</Chip>)}</div>
            </Field>
          </div>
        )}
      </Sheet>
    </>
  );
}
