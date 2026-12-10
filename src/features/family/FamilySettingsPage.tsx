import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { Share2 } from 'lucide-react';
import { formatCode } from '../couple/inviteCode';
import { Button, Card, Chip, Field, inputCls, PageHeader, Pill, Section, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { Switch } from '../cycle/LogSheet';
import { familyRepo } from './familyRepo';
import { FamilyGate } from './FamilyGate';
import { saveMode } from './FamilyProvider';
import { MAX_MEMBERS, NAME_MAX, ROLE_TH, type Role } from './model';
import type { FamilyPageCtx } from './useFamilyPage';

export const familyJoinUrl = (code: string) => `${location.origin}/fjoin/${code}`;

export function FamilySettingsPage() {
  return <FamilyGate>{(ctx) => <Settings ctx={ctx} />}</FamilyGate>;
}

function Settings({ ctx }: { ctx: FamilyPageCtx }) {
  const { f, uid, admin, nameOf } = ctx;
  const toast = useToast();
  const nav = useNavigate();
  const [name, setName] = useState(f.name);
  const [inviteRole, setInviteRole] = useState<Role>('member');
  const [invite, setInvite] = useState<{ code: string; expiresAt: number } | null>(null);
  const [qr, setQr] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  useEffect(() => setName(f.name), [f.name]);
  useEffect(() => {
    if (!invite) { setQr(''); return; }
    void QRCode.toDataURL(familyJoinUrl(invite.code), { margin: 1, width: 240, color: { dark: '#3B2A2F', light: '#FFFFFF' } }).then(setQr);
  }, [invite]);
  const full = f.members.length >= MAX_MEMBERS;

  const makeInvite = async () => {
    try { setInvite(await familyRepo.createInvite(f.id, uid, inviteRole)); } catch { toast('สร้างโค้ดไม่สำเร็จ'); }
  };
  const share = async () => {
    if (!invite) return;
    const url = familyJoinUrl(invite.code);
    const text = `มาอยู่บ้าน "${f.name}" ด้วยกันใน WeFlow โค้ด ${formatCode(invite.code)}`;
    if (navigator.share) { try { await navigator.share({ title: 'WeFlow · บ้านเรา', text, url }); } catch { /* cancelled */ } }
    else { await navigator.clipboard?.writeText(`${text} ${url}`); toast('คัดลอกลิงก์แล้ว'); }
  };
  const leave = async () => {
    try {
      const r = await familyRepo.leave(f, uid);
      saveMode('couple'); nav('/', { replace: true });
      toast(r === 'deleted' ? 'ลบบ้านและข้อมูลทั้งหมดแล้ว' : 'ออกจากบ้านแล้ว');
    }
    catch { toast('ออกจากบ้านไม่สำเร็จ'); }
  };
  const editingRole = editing ? f.roles[editing] ?? 'member' : 'member';

  return (
    <>
      <PageHeader title="สมาชิกและตั้งค่า" sub={f.name} />
      {admin && (
        <Card className="grid gap-2">
          <Field label="ชื่อบ้าน"><input className={inputCls} value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} /></Field>
          <Button variant="ghost" disabled={!name.trim() || name === f.name} onClick={() => void familyRepo.rename(f.id, name).then(() => toast('เปลี่ยนชื่อแล้ว')).catch(() => toast('บันทึกไม่สำเร็จ'))}>บันทึกชื่อ</Button>
        </Card>
      )}

      <Section title={`สมาชิก ${f.members.length}/${MAX_MEMBERS}`}>
        <Card className="divide-y divide-line p-0">
          {f.members.map((m) => (
            <div key={m} className="flex min-h-[52px] items-center justify-between gap-2 px-4 py-2">
              <span className="font-semibold">{nameOf(m)}</span>
              <span className="flex items-center gap-2">
                <Pill tone={f.roles[m] === 'admin' ? 'accent' : f.roles[m] === 'child' ? 'warn' : 'muted'}>{ROLE_TH[f.roles[m] ?? 'member']}</Pill>
                {admin && m !== uid && <button type="button" className="-mx-2 inline-flex min-h-[44px] items-center px-2 text-sm font-bold text-accent" onClick={() => setEditing(m)}>จัดการ</button>}
              </span>
            </div>
          ))}
        </Card>
      </Section>

      {admin && (
        <Section title="ชวนคนเข้าบ้าน">
          <Card className="grid gap-3">
            {full ? <p className="text-sm text-muted">บ้านนี้มีสมาชิกครบ {MAX_MEMBERS} คนแล้ว</p> : invite ? (
              <div className="grid justify-items-center gap-2 text-center">
                {qr && <img src={qr} alt="QR สำหรับเข้าบ้าน" className="h-40 w-40 rounded-2xl bg-white p-2" />}
                <p className="text-2xl font-bold tracking-widest">{formatCode(invite.code)}</p>
                <p className="text-xs text-muted">เข้าในฐานะ{ROLE_TH[inviteRole]} · ใช้ได้ 7 วัน ใช้ซ้ำได้จนกว่าจะหมดอายุ</p>
                <Button className="w-full" onClick={() => void share()}><Share2 size={18} /> แชร์ลิงก์เชิญ</Button>
                <button type="button" className="-mx-2 inline-flex min-h-[44px] items-center px-2 text-sm text-muted underline underline-offset-2" onClick={() => { void familyRepo.deleteInvite(invite.code).catch(() => {}); setInvite(null); }}>ยกเลิกโค้ดนี้</button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {(['member', 'child', 'admin'] as Role[]).map((r) => <Chip key={r} selected={inviteRole === r} onClick={() => setInviteRole(r)}>{ROLE_TH[r]}</Chip>)}
                </div>
                <p className="text-xs text-muted">{inviteRole === 'child' ? 'เด็ก: ใช้งานได้ แต่สร้างงานบ้าน กติกา วันสำคัญ และชวนคนอื่นไม่ได้' : inviteRole === 'admin' ? 'ผู้ดูแล: ชวนหรือเอาคนออก เปลี่ยนชื่อบ้านได้' : 'สมาชิก: ใช้ได้ทุกอย่างยกเว้นจัดการสมาชิก'}</p>
                <Button onClick={() => void makeInvite()}>สร้างโค้ดเชิญ</Button>
              </>
            )}
          </Card>
        </Section>
      )}

      <Card className="flex items-center justify-between gap-3">
        <div>
          <p className="font-bold">ให้บ้านนี้เห็นวันสอบของฉัน</p>
          <p className="text-xs text-muted">แสดงสอบที่ใกล้ถึงบนหน้าบ้าน และเตือนผู้ดูแลบ้านคืนก่อนสอบ (สอบจากตารางเรียน) ตั้งแยกได้ทีละบ้าน</p>
        </div>
        <Switch on={!!f.examShare?.[uid]} label="ให้บ้านนี้เห็นวันสอบของฉัน"
          onToggle={() => void familyRepo.setExamShare(f.id, uid, !f.examShare?.[uid]).catch(() => toast('บันทึกไม่สำเร็จ'))} />
      </Card>

      <Card className="grid gap-2 text-sm text-muted">
        <p className="font-bold text-ink">ความเป็นส่วนตัว</p>
        <p>คนในบ้านเห็นเวลาไม่ว่างของคุณเป็น "ไม่ว่าง" ถ้าคุณตั้งรายการเป็นส่วนตัวไว้ จะไม่เห็นชื่อรายการ</p>
        <p>กล่องบ่น ข้อตกลง ขอบคุณ นัด และรอบเดือน ใช้ได้เฉพาะโหมดแฟน ไม่แสดงในบ้านเด็ดขาด</p>
      </Card>

      <Button variant="danger" onClick={() => setConfirmLeave(true)}>{f.members.length === 1 ? 'ลบบ้านนี้' : 'ออกจากบ้านนี้'}</Button>

      <Sheet open={confirmLeave} onClose={() => setConfirmLeave(false)} title={f.members.length === 1 ? 'ลบบ้านนี้?' : 'ออกจากบ้าน?'}
        footer={<Button variant="danger" className="w-full" onClick={() => void leave()}>{f.members.length === 1 ? 'ลบบ้านถาวร' : 'ออกจากบ้าน'}</Button>}>
        {f.members.length === 1
          ? <p className="text-sm">คุณเป็นคนสุดท้ายในบ้าน ออกแล้ว<b>บ้านและข้อมูลทั้งหมดจะถูกลบถาวร</b> (นัด งานบ้าน ของที่ต้องซื้อ กติกา ข้อเสนอ ขอบคุณ วันสำคัญ) กู้คืนไม่ได้</p>
          : <p className="text-sm">ข้อมูลที่คุณเพิ่มไว้ในบ้าน (งาน ของที่ต้องซื้อ นัด) ยังอยู่กับบ้าน คนในบ้านจะไม่เห็นเวลาไม่ว่างและวันสอบของคุณอีก</p>}
      </Sheet>

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing ? nameOf(editing) : ''}>
        {editing && (
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2">
              {(['admin', 'member', 'child'] as Role[]).map((r) => (
                <Chip key={r} selected={editingRole === r} onClick={() => void familyRepo.setRole(f.id, editing, r).catch(() => toast('เปลี่ยนไม่สำเร็จ'))}>{ROLE_TH[r]}</Chip>
              ))}
            </div>
            <Button variant="danger" onClick={() => { void familyRepo.removeMember(f, editing).then(() => toast('เอาออกจากบ้านแล้ว')).catch(() => toast('ไม่สำเร็จ')); setEditing(null); }}>เอาออกจากบ้าน</Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
