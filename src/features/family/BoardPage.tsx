import { useState } from 'react';
import { HeartHandshake, ThumbsUp } from 'lucide-react';
import { DateKindIcon } from './icons';
import { keyOf, shortThai, today } from '../../lib/dates';
import { Button, Card, Chip, cx, EmptyState, Field, inputCls, PageHeader, Pill, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { familyRepo, useFamilyThanks, useHouseRules, useImportantDates, useSuggestions } from './familyRepo';
import { FamilyGate } from './FamilyGate';
import { DATE_KIND_TH, nextOccurrence, votesNeeded, type DateKind } from './model';
import type { FamilyPageCtx } from './useFamilyPage';

type Tab = 'rules' | 'ideas' | 'thanks' | 'dates';
const TABS: { id: Tab; th: string }[] = [{ id: 'rules', th: 'กติกา' }, { id: 'ideas', th: 'ข้อเสนอ' }, { id: 'thanks', th: 'ขอบคุณ' }, { id: 'dates', th: 'วันสำคัญ' }];

export function BoardPage() {
  return <FamilyGate>{(ctx) => <Board ctx={ctx} />}</FamilyGate>;
}

function Board({ ctx }: { ctx: FamilyPageCtx }) {
  const [tab, setTab] = useState<Tab>('rules');
  return (
    <>
      <PageHeader title="กระดานบ้าน" sub={ctx.f.name} />
      <div className="grid grid-cols-4 gap-1.5" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cx('min-h-[44px] rounded-xl border text-sm font-bold', tab === t.id ? 'border-accent bg-accent text-on-accent' : 'border-line bg-card text-muted')}>{t.th}</button>
        ))}
      </div>
      {tab === 'rules' && <Rules ctx={ctx} />}
      {tab === 'ideas' && <Ideas ctx={ctx} />}
      {tab === 'thanks' && <Thanks ctx={ctx} />}
      {tab === 'dates' && <Dates ctx={ctx} />}
    </>
  );
}

function Rules({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, manager, admin, nameOf } = ctx;
  const toast = useToast();
  const rules = useHouseRules(f.id);
  const [text, setText] = useState('');
  const need = votesNeeded(f.members.length);
  const add = async () => {
    try { await familyRepo.addRule(f, uid, text); setText(''); } catch { toast('เสนอไม่สำเร็จ'); }
  };
  const sorted = [...rules].sort((a, b) => (a.status === b.status ? b.updatedAt - a.updatedAt : a.status === 'proposed' ? -1 : 1));
  return (
    <>
      {manager && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void add(); }}>
          <input className={inputCls} value={text} maxLength={120} onChange={(e) => setText(e.target.value)} placeholder="เสนอกติกา เช่น ไม่เล่นมือถือตอนกินข้าว" aria-label="กติกาใหม่" />
          <Button type="submit" disabled={!text.trim()}>เสนอ</Button>
        </form>
      )}
      {sorted.length ? sorted.map((r) => (
        <Card key={r.id} className="grid gap-2">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold">{r.text}</p>
            <Pill tone={r.status === 'active' ? 'ok' : 'warn'}>{r.status === 'active' ? 'ใช้แล้ว' : `โหวต ${r.votes.length}/${need}`}</Pill>
          </div>
          <p className="text-xs text-muted">เสนอโดย {nameOf(r.by)} · เห็นด้วย: {r.votes.map(nameOf).join(', ')}</p>
          <div className="flex gap-2">
            {!r.votes.includes(uid) && <Button variant="ghost" className="min-h-[44px]" onClick={() => void familyRepo.voteRule(f, r, uid).catch(() => toast('โหวตไม่สำเร็จ'))}><ThumbsUp size={16} aria-hidden /> เห็นด้วย</Button>}
            {(r.by === uid || admin) && <button type="button" className="-mx-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-xs text-muted underline underline-offset-2" onClick={() => void familyRepo.removeRule(f.id, r.id).catch(() => {})}>ลบ</button>}
          </div>
        </Card>
      )) : <EmptyState title="ยังไม่มีกติกาบ้าน" body={`เสนอได้ ใช้จริงเมื่อเห็นด้วย ${need} คนขึ้นไป`} />}
    </>
  );
}

const DELAYS = [{ h: 0, th: 'ส่งเลย' }, { h: 1, th: 'อีก 1 ชม.' }, { h: 3, th: 'อีก 3 ชม.' }, { h: 24, th: 'พรุ่งนี้' }];

function Ideas({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, admin, nameOf } = ctx;
  const toast = useToast();
  const items = useSuggestions(f.id, uid);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [anon, setAnon] = useState(false);
  const [delay, setDelay] = useState(0);
  const now = Date.now();
  const send = async () => {
    try { await familyRepo.addSuggestion(f.id, uid, text, anon, now + delay * 3600_000); setOpen(false); setText(''); toast(delay ? 'ตั้งเวลาส่งแล้ว' : 'ส่งถึงทั้งบ้านแล้ว'); }
    catch { toast('ส่งไม่สำเร็จ'); }
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}>+ ส่งข้อเสนอถึงทั้งบ้าน</Button>
      {items.length ? items.map((s) => (
        <Card key={s.id} className="grid gap-1">
          <p className="whitespace-pre-wrap">{s.text}</p>
          <p className="text-xs text-muted">
            {s.author ? (s.author === uid ? 'จากฉัน' : `จาก ${nameOf(s.author)}`) : 'ไม่บอกชื่อ'} · {s.deliverAt > now ? `จะส่ง ${new Date(s.deliverAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}` : shortThai(keyOf(new Date(s.deliverAt)))}
          </p>
          {((s.author === uid) || admin) && <button type="button" className="justify-self-start -mx-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-xs text-muted underline underline-offset-2" onClick={() => void familyRepo.removeSuggestion(f.id, s.id).catch(() => {})}>ลบ</button>}
        </Card>
      )) : <EmptyState title="ยังไม่มีข้อเสนอ" body="อยากให้บ้านเปลี่ยนอะไร บอกได้ เลือกไม่บอกชื่อก็ได้" />}
      <Sheet open={open} onClose={() => setOpen(false)} title="ข้อเสนอถึงทั้งบ้าน" footer={<Button className="w-full" disabled={!text.trim()} onClick={() => void send()}>ส่ง</Button>}>
        <div className="grid gap-3">
          <textarea className={cx(inputCls, 'min-h-[120px] py-2')} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="อยากให้วันอาทิตย์ไปเที่ยวด้วยกัน" aria-label="ข้อเสนอ" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> ไม่บอกชื่อ (ลบทีหลังไม่ได้ เพราะไม่มีใครรู้ว่าใครส่ง)</label>
          <Field label="ส่งเมื่อไหร่"><div className="flex flex-wrap gap-2">{DELAYS.map((d) => <Chip key={d.h} selected={delay === d.h} onClick={() => setDelay(d.h)}>{d.th}</Chip>)}</div></Field>
        </div>
      </Sheet>
    </>
  );
}

function Thanks({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, nameOf } = ctx;
  const toast = useToast();
  const items = useFamilyThanks(f.id);
  const others = f.members.filter((m) => m !== uid);
  const [to, setTo] = useState(others[0] ?? '');
  const [text, setText] = useState('');
  const send = async () => {
    try { await familyRepo.addThanks(f.id, uid, to, text); setText(''); toast('ส่งคำขอบคุณแล้ว 💛'); } catch { toast('ส่งไม่สำเร็จ'); }
  };
  return (
    <>
      {others.length > 0 ? (
        <Card className="grid gap-2">
          <div className="flex flex-wrap gap-2">{others.map((m) => <Chip key={m} selected={to === m} onClick={() => setTo(m)}>{nameOf(m)}</Chip>)}</div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim() && to) void send(); }}>
            <input className={inputCls} value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder={`ขอบคุณ${nameOf(to)}ที่...`} aria-label="คำขอบคุณ" />
            <Button type="submit" disabled={!text.trim() || !to}>ส่ง</Button>
          </form>
        </Card>
      ) : <Card className="text-sm text-muted">ชวนคนเข้าบ้านก่อน แล้วค่อยขอบคุณกัน</Card>}
      {[...items].sort((a, b) => b.createdAt - a.createdAt).map((t) => (
        <Card key={t.id} className="grid gap-1">
          <p className="flex items-center gap-1.5 text-xs font-bold text-accent"><HeartHandshake size={14} aria-hidden /> {nameOf(t.from)} → {nameOf(t.to)}</p>
          <p>{t.text}</p>
          {t.from === uid && <button type="button" className="-mx-2 min-h-[44px] justify-self-start px-2 text-xs text-muted underline" onClick={() => void familyRepo.removeThanks(f.id, t.id).catch(() => {})}>ลบ</button>}
        </Card>
      ))}
    </>
  );
}

function Dates({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, manager } = ctx;
  const toast = useToast();
  const items = useImportantDates(f.id);
  const tk = keyOf(today());
  const [draft, setDraft] = useState<{ title: string; date: string; kind: DateKind; withYear: boolean } | null>(null);
  const save = async () => {
    if (!draft || !draft.title.trim() || !draft.date) return;
    try {
      await familyRepo.addDate(f.id, uid, { title: draft.title.trim(), monthDay: draft.date.slice(5), year: draft.withYear ? +draft.date.slice(0, 4) : undefined, kind: draft.kind });
      setDraft(null);
    } catch { toast('บันทึกไม่สำเร็จ'); }
  };
  const list = items.map((d) => ({ d, n: nextOccurrence(d, tk) })).sort((a, b) => a.n.days - b.n.days);
  return (
    <>
      {manager && <Button onClick={() => setDraft({ title: '', date: tk, kind: 'birthday', withYear: true })}>+ เพิ่มวันสำคัญ</Button>}
      {list.length ? (
        <Card className="divide-y divide-line p-0">
          {list.map(({ d, n }) => (
            <div key={d.id} className="flex min-h-[52px] items-center justify-between gap-2 px-4 py-2">
              <div>
                <p className="flex items-center gap-1.5 font-semibold"><DateKindIcon kind={d.kind} /> {d.title}</p>
                <p className="text-xs text-muted">{DATE_KIND_TH[d.kind]} · {shortThai(n.dateKey)}{n.age ? (d.kind === 'birthday' ? ` · ครบ ${n.age} ปี` : ` · ปีที่ ${n.age}`) : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                <Pill tone={n.days <= 3 ? 'accent' : 'muted'}>{n.days === 0 ? 'วันนี้!' : `อีก ${n.days} วัน`}</Pill>
                {manager && <button type="button" className="-mx-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-xs text-muted underline underline-offset-2" onClick={() => void familyRepo.removeDate(f.id, d.id).catch(() => {})}>ลบ</button>}
              </div>
            </div>
          ))}
        </Card>
      ) : <EmptyState title="ยังไม่มีวันสำคัญ" body="ใส่วันเกิด วันครบรอบ แล้วจะมีนับถอยหลังและแจ้งเตือนล่วงหน้า 3 วัน" />}
      <Sheet open={!!draft} onClose={() => setDraft(null)} title="วันสำคัญ" footer={<Button className="w-full" onClick={() => void save()}>บันทึก</Button>}>
        {draft && (
          <div className="grid gap-3">
            <Field label="ของใคร / อะไร"><input className={inputCls} value={draft.title} maxLength={40} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="วันเกิดแม่" /></Field>
            <div className="flex flex-wrap gap-2">{(['birthday', 'anniversary', 'other'] as DateKind[]).map((k) => <Chip key={k} selected={draft.kind === k} onClick={() => setDraft({ ...draft, kind: k })}>{DATE_KIND_TH[k]}</Chip>)}</div>
            <Field label="วันที่"><input type="date" className={inputCls} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={draft.withYear} onChange={(e) => setDraft({ ...draft, withYear: e.target.checked })} /> นับอายุ / จำนวนปีด้วย</label>
          </div>
        )}
      </Sheet>
    </>
  );
}
