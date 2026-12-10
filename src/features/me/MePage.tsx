import { HeartHandshake } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { NotifySettings } from '../notify/NotifySettings';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { keyOf, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { profileRepo } from '../auth/profileRepo';
import { useCouple } from '../couple/CoupleProvider';
import { coupleRepo } from '../couple/coupleRepo';
import { useCycle } from '../cycle/CycleProvider';
import { cycleRepo, type ShareLevel } from '../cycle/cycleRepo';
import { Switch } from '../cycle/LogSheet';
import { useTheme } from '../theme/ThemeProvider';
import type { ThemeMode } from '../theme/resolveTheme';
import { b64, hashPin, newSalt, readLock, verifyPin, writeLock, type LockConfig } from '../lock/pin';
import { bioAvailable } from '../lock/LockProvider';
import { Button, Card, Chip, Field, inputCls, PageHeader, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { buildExport, downloadJson } from './exportData';
import { deleteAccount } from './deleteAccount';
import { busyRepo } from '../calendar/busyRepo';
import { usRepo } from '../us/usRepo';
import { FeedbackSheet } from '../admin/FeedbackSheet';
import { useIsAdmin } from '../admin/useIsAdmin';

function Row({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
      <div className="min-w-0 flex-1"><p className="font-semibold">{title}</p>{sub && <p className="text-xs text-muted">{sub}</p>}</div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="flex items-center overflow-hidden rounded-xl border border-line">
      <button aria-label={`ลด${label}`} className="h-10 w-10 bg-pill-bg text-lg font-bold text-pill-ink" onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <output className="w-12 text-center font-bold tabular-nums">{value}</output>
      <button aria-label={`เพิ่ม${label}`} className="h-10 w-10 bg-pill-bg text-lg font-bold text-pill-ink" onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  );
}

type PinFlow = null | 'setup' | 'disable' | 'change';

function PinSheet({ flow, onDone }: { flow: PinFlow; onDone: (msg?: string) => void }) {
  const [step, setStep] = useState<'verify' | 'new' | 'confirm'>('new');
  const [first, setFirst] = useState('');
  const [v, setV] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { setStep(flow === 'setup' ? 'new' : 'verify'); setFirst(''); setV(''); setErr(''); }, [flow]);
  if (!flow) return <Sheet open={false} onClose={() => onDone()} title="">{null}</Sheet>;
  const title = step === 'verify' ? 'ใส่ PIN ปัจจุบัน' : step === 'new' ? 'ตั้ง PIN 4 หลัก' : 'ยืนยัน PIN อีกครั้ง';

  async function next() {
    if (!/^\d{4}$/.test(v)) return setErr('PIN ต้องเป็นตัวเลข 4 หลัก');
    setErr('');
    const cfg = readLock();
    if (step === 'verify') {
      if (!cfg || !(await verifyPin(v, cfg))) { setV(''); return setErr('PIN ไม่ถูกต้อง'); }
      if (flow === 'disable') { writeLock(null); return onDone('ปิด PIN แล้ว'); }
      setStep('new'); setV(''); return;
    }
    if (step === 'new') { setFirst(v); setStep('confirm'); setV(''); return; }
    if (v !== first) { setStep('new'); setV(''); setFirst(''); return setErr('PIN ไม่ตรงกัน ลองใหม่'); }
    const salt = newSalt();
    writeLock({ ...(cfg ?? { after: 60 }), salt, hash: await hashPin(v, salt) } as LockConfig);
    onDone(flow === 'setup' ? 'เปิด PIN แล้ว 🔒' : 'เปลี่ยน PIN แล้ว');
  }

  return (
    <Sheet open onClose={() => onDone()} title={title} footer={<><span className="flex-1" /><Button variant="ghost" onClick={() => onDone()}>ยกเลิก</Button><Button onClick={next}>ต่อไป</Button></>}>
      <input autoFocus type="password" inputMode="numeric" pattern="\d*" maxLength={4} className={`${inputCls} text-center text-2xl tracking-[1em]`} value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && next()} aria-label={title} />
      {err && <p role="alert" className="text-sm text-warn">{err}</p>}
    </Sheet>
  );
}

export function MePage() {
  const { user, profile, signOut } = useAuth();
  const { couple, partnerName } = useCouple();
  const { settings, entries } = useCycle();
  const { mode, setMode } = useTheme();
  const toast = useToast();
  const [nick, setNick] = useState(profile?.nickname ?? '');
  const [pinFlow, setPinFlow] = useState<PinFlow>(null);
  const [lock, setLock] = useState(readLock());
  const [bio, setBio] = useState(false);
  const [confirmDel, setConfirmDel] = useState('');
  const [delOpen, setDelOpen] = useState(false);
  const [fbOpen, setFbOpen] = useState(false);
  const isAdmin = useIsAdmin(user);
  useEffect(() => { bioAvailable().then(setBio); }, []);
  useEffect(() => { setNick(profile?.nickname ?? ''); }, [profile?.nickname]);
  if (!user || !profile) return null;

  const setTheme = (m: ThemeMode) => { setMode(m); profileRepo.update(user.uid, { theme: m }).catch(() => {}); };
  const share: [ShareLevel, string][] = [['none', 'ไม่แชร์'], ['phase', 'ช่วงและคาดการณ์'], ['phase_fertile', '+ ช่วงเจริญพันธุ์'], ['calendar', '+ ปฏิทินรอบเดือน']];

  async function toggleBio() {
    const cfg = readLock(); if (!cfg) return;
    if (cfg.bioId) { const { bioId: _b, ...rest } = cfg; void _b; writeLock(rest as LockConfig); setLock(readLock()); return; }
    try {
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'WeFlow' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: user!.email ?? 'weflow', displayName: profile!.nickname },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000,
      } }) as PublicKeyCredential;
      writeLock({ ...cfg, bioId: b64(cred.rawId) }); setLock(readLock()); toast('เปิด Face ID / ลายนิ้วมือแล้ว');
    } catch { toast('ยกเลิกการตั้งค่า'); }
  }

  async function exportAll() {
    try {
      const cid = couple?.id;
      const read = async (name: string) => (cid ? (await getDocs(collection(db, 'couples', cid, name))).docs.map((d) => ({ id: d.id, ...d.data() })) : []);
      const [appts, agreements, thanks] = await Promise.all(['appointments', 'agreements', 'thanks'].map(read));
      const busy = await busyRepo.readMine(user!.uid);
      const complaints = cid ? await usRepo.readComplaints(cid, user!.uid) : [];
      downloadJson(buildExport({ uid: user!.uid, profile, cycle: { entries, settings }, couple, busy: busy as never, appts, complaints, agreements, thanks }, new Date()), `weflow-${keyOf(today())}.json`);
    } catch (e) {
      console.warn('export failed', e);
      toast('ดาวน์โหลดข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
  }

  return (
    <>
      <PageHeader title="ฉัน" />
      <Card>
        <div className="flex items-center gap-3">
          {profile.photoURL ? <img src={profile.photoURL} alt="" referrerPolicy="no-referrer" className="h-12 w-12 rounded-full object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-full bg-me text-lg font-bold">{profile.nickname[0]}</span>}
          <div className="min-w-0 flex-1"><p className="truncate font-bold">{profile.displayName || profile.nickname}</p><p className="truncate text-xs text-muted">{user.email}</p></div>
        </div>
        <div className="mt-3 flex gap-2">
          <input className={inputCls} value={nick} maxLength={24} onChange={(e) => setNick(e.target.value)} aria-label="ชื่อเล่น" />
          <Button variant="ghost" disabled={!nick.trim() || nick === profile.nickname} onClick={async () => { await profileRepo.update(user.uid, { nickname: nick.trim() }); toast('เปลี่ยนชื่อแล้ว'); }}>บันทึก</Button>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">คู่ของฉัน</h2>
        {couple ? (
          <>
            <Row title={`จับคู่กับ ${partnerName}`} sub="ข้อมูลร่วมกันแบบเรียลไทม์"><HeartHandshake size={20} aria-hidden className="text-accent" /></Row>
            <div className="border-b border-line py-3">
              <Field label="วันเริ่มคบ" hint="ใช้นับวันที่คบกันและเตือนวันครบรอบ">
                <input type="date" className={inputCls} value={couple.since ?? ''} max={keyOf(today())} onChange={(e) => coupleRepo.setSince(couple.id, e.target.value || null)} />
              </Field>
            </div>
            <Button variant="danger" className="mt-2 w-full" onClick={async () => { if (confirm(`ยกเลิกการจับคู่กับ ${partnerName}? ข้อมูลร่วมเดิมจะอ่านได้อย่างเดียว`)) { await coupleRepo.leave(couple.id, user.uid); toast('ยกเลิกการจับคู่แล้ว'); } }}>ยกเลิกการจับคู่</Button>
          </>
        ) : <Link to="/pair"><Button className="w-full">จับคู่กับแฟน</Button></Link>}
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">ธีม</h2>
        <div className="grid grid-cols-3 gap-2">
          {([['system', 'ตามระบบ'], ['light', 'สว่าง'], ['dark', 'มืด']] as [ThemeMode, string][]).map(([m, l]) => <Chip key={m} selected={mode === m} onClick={() => setTheme(m)}>{l}</Chip>)}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="เริ่มหาเวลาว่างตั้งแต่"><input type="time" className={inputCls} value={profile.wakeWindow.start} onChange={(e) => profileRepo.update(user.uid, { wakeWindow: { ...profile.wakeWindow, start: e.target.value } })} /></Field>
          <Field label="ถึง"><select className={inputCls} value={profile.wakeWindow.end} onChange={(e) => profileRepo.update(user.uid, { wakeWindow: { ...profile.wakeWindow, end: e.target.value } })}>
            {['20:00', '21:00', '22:00', '23:00', '24:00'].map((t) => <option key={t} value={t}>{t === '24:00' ? 'เที่ยงคืน' : t}</option>)}
          </select></Field>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">รอบเดือน</h2>
        <Row title="ติดตามรอบเดือน" sub="ปิดได้ถ้าไม่ใช้"><Switch on={profile.cycleEnabled} onToggle={() => profileRepo.update(user.uid, { cycleEnabled: !profile.cycleEnabled })} label="ติดตามรอบเดือน" /></Row>
        {profile.cycleEnabled && (
          <>
            <div className="py-3">
              <p className="font-semibold">แชร์ให้แฟนเห็น</p>
              <p className="mb-2 text-xs text-muted">ไม่แชร์โน้ต อารมณ์ อาการ หรือเรื่องเพศสัมพันธ์เด็ดขาด{settings.shareLevel === 'calendar' ? ' · แฟนเห็นวันที่มีประจำเดือน (6 เดือนล่าสุด) วันที่คาดว่ามา และช่วงเจริญพันธุ์ ในปฏิทินบนหน้าแรกของแฟน' : ''}</p>
              <div className="flex flex-wrap gap-2">{share.map(([k, l]) => <Chip key={k} selected={settings.shareLevel === k} onClick={() => cycleRepo.updateSettings(user.uid, { shareLevel: k })}>{l}</Chip>)}</div>
            </div>
            <Row title="รอบปกติ" sub="ใช้จนกว่าจะบันทึกครบ 2 รอบ"><Stepper label="รอบปกติ" value={settings.cycleLength} min={20} max={45} onChange={(n) => cycleRepo.updateSettings(user.uid, { cycleLength: n })} /></Row>
            <Row title="จำนวนวันมีประจำเดือน"><Stepper label="จำนวนวัน" value={settings.periodLength} min={2} max={10} onChange={(n) => cycleRepo.updateSettings(user.uid, { periodLength: n })} /></Row>
            <Link to="/cycle" className="mt-1 block text-center text-sm font-semibold text-accent">เปิดปฏิทินรอบเดือน</Link>
          </>
        )}
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">ล็อกแอป</h2>
        <Row title="PIN 4 หลัก" sub="ถามทุกครั้งที่เปิดแอป"><Switch on={!!lock} onToggle={() => setPinFlow(lock ? 'disable' : 'setup')} label="PIN" /></Row>
        {lock && bio && <Row title="Face ID / ลายนิ้วมือ"><Switch on={!!lock.bioId} onToggle={toggleBio} label="Face ID" /></Row>}
        {lock && (
          <Row title="ล็อกอัตโนมัติ">
            <select className={`${inputCls} w-32`} value={lock.after} onChange={(e) => { writeLock({ ...lock, after: Number(e.target.value) as LockConfig['after'] }); setLock(readLock()); }}>
              <option value={0}>ทันที</option><option value={60}>หลัง 1 นาที</option><option value={300}>หลัง 5 นาที</option>
            </select>
          </Row>
        )}
        {lock && <Button variant="ghost" className="mt-2 w-full" onClick={() => setPinFlow('change')}>เปลี่ยน PIN</Button>}
      </Card>

      <NotifySettings />

      <Card className="grid gap-2">
        <h2 className="font-bold">ติดตั้งแอป</h2>
        <p className="text-sm text-muted">iPhone: กดปุ่มแชร์ใน Safari → “เพิ่มไปยังหน้าจอโฮม” · Android: เมนู ⋮ → “ติดตั้งแอป”</p>
      </Card>

      <Card className="grid gap-2">
        <h2 className="font-bold">ข้อมูลของฉัน</h2>
        <Link to="/privacy" className="flex min-h-[44px] items-center justify-between rounded-2xl border border-line px-4 text-sm font-bold">ความเป็นส่วนตัว: ใครเห็นอะไร <span aria-hidden>›</span></Link>
        <button type="button" onClick={() => setFbOpen(true)} className="flex min-h-[44px] items-center justify-between rounded-2xl border border-line px-4 text-sm font-bold">แจ้งปัญหา / เสนอไอเดีย <span aria-hidden>›</span></button>
        {isAdmin && <Link to="/admin" className="flex min-h-[44px] items-center justify-between rounded-2xl border border-accent px-4 text-sm font-bold text-accent">แอดมิน <span aria-hidden>›</span></Link>}
        <Button variant="ghost" onClick={exportAll}>ดาวน์โหลดข้อมูล (JSON)</Button>
        <Button variant="ghost" onClick={() => { if (confirm('ออกจากระบบ?')) signOut(); }}>ออกจากระบบ</Button>
        <Button variant="danger" onClick={() => setDelOpen(true)}>ลบบัญชี</Button>
      </Card>

      <FeedbackSheet uid={user.uid} open={fbOpen} onClose={() => setFbOpen(false)} onSent={() => { setFbOpen(false); toast('ส่งแล้ว ขอบคุณมาก 💛'); }} />
      <PinSheet flow={pinFlow} onDone={(msg) => { setPinFlow(null); setLock(readLock()); if (msg) toast(msg); }} />
      <Sheet open={delOpen} onClose={() => setDelOpen(false)} title="ลบบัญชีถาวร" footer={<><span className="flex-1" /><Button variant="ghost" onClick={() => setDelOpen(false)}>ยกเลิก</Button>
        <Button variant="danger" disabled={confirmDel !== 'ลบ'} onClick={async () => { try { await deleteAccount(user.uid); writeLock(null); } catch { toast('ลบไม่สำเร็จ ลองใหม่อีกครั้ง'); } }}>ลบถาวร</Button></>}>
        <p className="text-sm">ข้อมูลรอบเดือน ตารางของคุณ การตั้งค่าแจ้งเตือน และบัญชีจะถูกลบและกู้คืนไม่ได้ การจับคู่จะสิ้นสุด แนะนำให้ดาวน์โหลดข้อมูลก่อน</p>
        <Field label='พิมพ์ "ลบ" เพื่อยืนยัน'><input className={inputCls} value={confirmDel} onChange={(e) => setConfirmDel(e.target.value)} /></Field>
      </Sheet>
    </>
  );
}
