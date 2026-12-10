import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useCouple } from '../couple/CoupleProvider';
import { Button, Card, Chip, cx, EmptyState, inputCls, PageHeader, Pill } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { acceptAgreement, confirmCancel, editAgreement, needsMyAccept, requestCancel, type Agreement } from './agreements';
import { complaintState, DELAY_HOURS, deliverAtFor, LEVEL_TH, markResolved, type Complaint, type ComplaintLevel, type DelayHours } from './complaints';
import { useAgreements, useComplaints, useThanks, usRepo, type Reply } from './usRepo';

type Tab = 'complaints' | 'agreements' | 'thanks';
const ago = (ms: number) => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'เมื่อสักครู่' : m < 60 ? `${m} นาทีที่แล้ว` : m < 1440 ? `${Math.round(m / 60)} ชม.ที่แล้ว` : `${Math.round(m / 1440)} วันที่แล้ว`; };
const timeOf = (ms: number) => new Date(ms).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

function ComplaintCard({ c }: { c: Complaint }) {
  const { user } = useAuth();
  const { couple, partnerName } = useCouple();
  const [replies, setReplies] = useState<Reply[]>([]);
  const [text, setText] = useState('');
  const members = couple!.members;
  const me = user!.uid, mine = c.author === me;
  const st = complaintState(c, Date.now(), members);
  useEffect(() => (st === 'scheduled' ? undefined : usRepo.watchReplies(couple!.id, c.id, setReplies)), [couple, c.id, st]);
  const name = (uid: string) => (uid === me ? 'คุณ' : partnerName);

  return (
    <Card className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <b className="text-sm">{mine ? 'คุณบ่น' : `${partnerName} บ่น`}</b>
        <Pill tone="warn">{LEVEL_TH[c.level]}</Pill>
      </div>
      <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{c.text}</p>
      {replies.map((r) => <p key={r.id} className="ml-3 border-l-2 border-line pl-3 text-sm"><b>{name(r.author)}:</b> {r.text}</p>)}
      {st === 'scheduled' && mine && (
        <div className="flex items-center justify-between text-sm text-muted">
          <span>จะส่งตอน {timeOf(c.deliverAt)}</span>
          <Button variant="ghost" className="min-h-[44px]" onClick={() => usRepo.cancelComplaint(couple!.id, c.id)}>ยกเลิก</Button>
        </div>
      )}
      {st === 'awaiting_ack' && (mine ? <p className="text-sm text-muted">รอ {partnerName} รับทราบ</p> : <Button onClick={() => usRepo.ack(couple!.id, c.id)}>รับทราบ</Button>)}
      {st === 'open' && (
        <>
          <div className="flex gap-2">
            <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="ตอบกลับ…" />
            <button aria-label="ส่ง" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-on-accent" onClick={async () => { if (!text.trim()) return; await usRepo.reply(couple!.id, c.id, me, text.trim()); setText(''); }}><Send size={18} /></button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">{c.resolvedBy.length ? `${c.resolvedBy.map(name).join(', ')} กดเคลียร์แล้ว` : ago(c.createdAt)}</span>
            {!c.resolvedBy.includes(me) && <Button variant="ghost" className="min-h-[44px]" onClick={() => usRepo.setResolvedBy(couple!.id, c.id, markResolved(c, me).resolvedBy)}>เคลียร์แล้ว</Button>}
          </div>
        </>
      )}
      {st === 'resolved' && <Pill tone="ok" className="w-max">เคลียร์แล้ว ✓</Pill>}
    </Card>
  );
}

function Complaints() {
  const { user } = useAuth();
  const { couple, partnerName } = useCouple();
  const list = useComplaints();
  const toast = useToast();
  const [text, setText] = useState('');
  const [level, setLevel] = useState<ComplaintLevel>('annoyed');
  const [delay, setDelay] = useState<DelayHours>(0);
  const [showResolved, setShowResolved] = useState(false);
  const members = couple!.members;
  const active = list.filter((c) => complaintState(c, Date.now(), members) !== 'resolved');
  const resolved = list.filter((c) => complaintState(c, Date.now(), members) === 'resolved');

  async function send() {
    if (!text.trim()) return;
    const now = Date.now();
    await usRepo.addComplaint(couple!.id, { author: user!.uid, text: text.trim(), level, deliverAt: deliverAtFor(now, delay), resolvedBy: [], createdAt: now });
    setText(''); setDelay(0);
    toast(delay ? `จะส่งให้ ${partnerName} ใน ${delay} ชม.` : `ส่งให้ ${partnerName} แล้ว`);
  }

  return (
    <>
      <Card className="grid gap-3">
        <div className="flex items-center justify-between"><b>เขียนเรื่องที่อยากบ่น</b><span className="text-xs text-muted">ส่งให้ {partnerName}</span></div>
        <textarea className={`${inputCls} min-h-[84px] py-2`} value={text} onChange={(e) => setText(e.target.value)} placeholder="เล่าตรงๆ ว่าไม่โอเคเรื่องอะไร และอยากให้เป็นยังไง" />
        <div className="flex flex-wrap gap-2">{(Object.keys(LEVEL_TH) as ComplaintLevel[]).map((l) => <Chip key={l} selected={level === l} onClick={() => setLevel(l)}>{LEVEL_TH[l]}</Chip>)}</div>
        <div className="grid gap-1.5">
          <span className="text-xs text-muted">ส่งตอนใจเย็นแล้ว</span>
          <div className="flex flex-wrap gap-2">{DELAY_HOURS.map((h) => <Chip key={h} selected={delay === h} onClick={() => setDelay(h)}>{h === 0 ? 'ส่งเลย' : `${h} ชม.`}</Chip>)}</div>
        </div>
        <Button onClick={send} disabled={!text.trim()}>ส่ง</Button>
      </Card>
      {active.map((c) => <ComplaintCard key={c.id} c={c} />)}
      {!active.length && <EmptyState title="ไม่มีเรื่องค้าง" body="เยี่ยมเลย ทั้งคู่เคลียร์กันหมดแล้ว" />}
      {resolved.length > 0 && <button className="-mx-2 inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-muted underline underline-offset-2" onClick={() => setShowResolved(!showResolved)}>{showResolved ? 'ซ่อน' : `ดูเรื่องที่เคลียร์แล้ว (${resolved.length})`}</button>}
      {showResolved && resolved.map((c) => <ComplaintCard key={c.id} c={c} />)}
    </>
  );
}

function AgreementCard({ a }: { a: Agreement }) {
  const { user } = useAuth();
  const { couple, partnerName } = useCouple();
  const toast = useToast();
  const [edit, setEdit] = useState<string | null>(null);
  const me = user!.uid;
  const save = (next: Agreement) => usRepo.saveAgreement(couple!.id, next).catch(() => toast('บันทึกไม่สำเร็จ'));
  const badge = (uid: string, label: string) => <span className={cx('grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold', a.acceptedBy.includes(uid) ? 'bg-ok-bg text-ok' : 'bg-line text-muted')}>{label}</span>;
  const [m1, m2] = couple!.members;
  return (
    <Card className="grid gap-2">
      {edit === null ? <p className="font-semibold">{a.text}</p> : <textarea className={`${inputCls} min-h-[64px] py-2`} value={edit} onChange={(e) => setEdit(e.target.value)} />}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">{a.status === 'active' ? 'ใช้อยู่ · ยอมรับทั้งคู่' : a.status === 'proposed' ? 'รอยอมรับ' : a.status === 'cancel_requested' ? `${a.cancelRequestedBy === me ? 'คุณ' : partnerName} ขอยกเลิก` : 'ยกเลิกแล้ว'}</span>
        <div className="flex gap-1">{badge(m1, (couple!.names[m1] ?? '?')[0])}{badge(m2, (couple!.names[m2] ?? '?')[0])}</div>
      </div>
      <div className="flex flex-wrap gap-2">
        {a.status === 'proposed' && !a.acceptedBy.includes(me) && <Button className="min-h-[44px]" onClick={() => save(acceptAgreement(a, me))}>ยอมรับ</Button>}
        {a.status === 'cancel_requested' && a.cancelRequestedBy !== me && <Button className="min-h-[44px]" onClick={() => save(confirmCancel(a, me))}>ยืนยันยกเลิก</Button>}
        {a.status !== 'cancelled' && (edit === null
          ? <Button variant="ghost" className="min-h-[44px]" onClick={() => setEdit(a.text)}>แก้ไข</Button>
          : <Button className="min-h-[44px]" onClick={async () => { if (edit.trim()) await save(editAgreement(a, me, edit)); setEdit(null); }}>บันทึก (ต้องยอมรับใหม่)</Button>)}
        {a.status === 'active' && <Button variant="ghost" className="min-h-[44px]" onClick={() => save(requestCancel(a, me))}>ขอยกเลิก</Button>}
      </div>
    </Card>
  );
}

function Agreements() {
  const { user } = useAuth();
  const { couple } = useCouple();
  const list = useAgreements();
  const [text, setText] = useState('');
  const order = { cancel_requested: 0, proposed: 1, active: 2, cancelled: 3 } as const;
  const sorted = [...list].sort((a, b) => order[a.status] - order[b.status]);
  return (
    <>
      <Card className="grid gap-2">
        <b>เสนอข้อตกลงใหม่</b>
        <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="เช่น ทะเลาะแล้วห้ามข้ามคืน" />
        <Button disabled={!text.trim()} onClick={async () => { await usRepo.addAgreement(couple!.id, { text: text.trim(), proposedBy: user!.uid, acceptedBy: [user!.uid], version: 1, status: 'proposed' }); setText(''); }}>เสนอ</Button>
      </Card>
      {sorted.filter((a) => a.status !== 'cancelled').map((a) => <AgreementCard key={a.id} a={a} />)}
      {!list.length && <EmptyState title="ยังไม่มีข้อตกลง" body="ตกลงกติกาของเราสองคน ต้องยอมรับทั้งคู่ถึงจะมีผล" />}
    </>
  );
}

function ThanksTab() {
  const { user } = useAuth();
  const { couple, partnerName } = useCouple();
  const list = useThanks();
  const [text, setText] = useState('');
  return (
    <>
      <Card className="grid gap-2">
        <b>ขอบคุณ / ชม {partnerName}</b>
        <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="วันนี้ขอบคุณที่…" />
        <Button disabled={!text.trim()} onClick={async () => { await usRepo.addThanks(couple!.id, user!.uid, text.trim()); setText(''); }}>ส่ง</Button>
      </Card>
      {list.map((t) => (
        <Card key={t.id} className="grid gap-1">
          <span className="text-xs text-muted">{t.author === user!.uid ? 'คุณ' : partnerName} · {ago(t.createdAt)}</span>
          <p>{t.text}</p>
        </Card>
      ))}
    </>
  );
}

export function UsPage() {
  const { user } = useAuth();
  const { couple } = useCouple();
  const agreements = useAgreements();
  const [tab, setTab] = useState<Tab>('complaints');
  if (!couple || !user) return <><PageHeader title="เรา" /><EmptyState title="จับคู่กับแฟนก่อน" body="กล่องบ่น ข้อตกลง และคำขอบคุณ ใช้ร่วมกันสองคน" action={<Link to="/pair"><Button>จับคู่กับแฟน</Button></Link>} /></>;
  const pendingAgree = agreements.filter((a) => needsMyAccept(a, user.uid)).length;
  const tabs: [Tab, string, number][] = [['complaints', 'กล่องบ่น', 0], ['agreements', 'ข้อตกลง', pendingAgree], ['thanks', 'ขอบคุณ', 0]];
  return (
    <>
      <PageHeader title="เรา" />
      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-card p-1">
        {tabs.map(([k, l, n]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('relative min-h-[44px] rounded-xl text-sm font-semibold', tab === k ? 'bg-accent text-on-accent' : 'text-muted')}>
            {l}{n > 0 && <span className="ml-1 rounded-full bg-pill-bg px-1.5 text-[10px] text-pill-ink">{n}</span>}
          </button>
        ))}
      </div>
      {tab === 'complaints' && <Complaints />}
      {tab === 'agreements' && <Agreements />}
      {tab === 'thanks' && <ThanksTab />}
    </>
  );
}
