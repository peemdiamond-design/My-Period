import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { Share2 } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { Button, Card, Field, inputCls, PageHeader } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { coupleRepo, InviteError } from './coupleRepo';
import { useCouple } from './CoupleProvider';
import { formatCode, INVITE_ERROR_TH, normalizeCode, type InviteCheck } from './inviteCode';

const joinUrl = (code: string) => `${location.origin}/join/${code}`;

export function PairPage() {
  const { user, profile } = useAuth();
  const { couple } = useCouple();
  const toast = useToast();
  const nav = useNavigate();
  const params = useParams();
  const [invite, setInvite] = useState<{ code: string; expiresAt: number } | null>(null);
  const [qr, setQr] = useState('');
  const [input, setInput] = useState(params.code ? normalizeCode(params.code) : '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (couple) nav('/', { replace: true }); }, [couple, nav]);

  async function makeInvite() {
    if (!user || !profile) return;
    setBusy(true);
    try {
      const inv = await coupleRepo.createInvite(user.uid, profile.nickname, profile.photoURL);
      setInvite(inv);
      setQr(await QRCode.toDataURL(joinUrl(inv.code), { margin: 1, width: 240, color: { dark: '#3B2A2F', light: '#FFFFFF' } }));
    } catch { toast('สร้างโค้ดไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    setBusy(false);
  }

  async function redeem() {
    if (!user || !profile) return;
    const code = normalizeCode(input);
    if (code.length !== 6) return setErr('โค้ดต้องมี 6 ตัว');
    setBusy(true); setErr('');
    try {
      await coupleRepo.redeem(code, { uid: user.uid, name: profile.nickname, photo: profile.photoURL, coupleId: profile.coupleId });
      toast('จับคู่สำเร็จ 💞');
    } catch (e) {
      setErr(e instanceof InviteError ? INVITE_ERROR_TH[e.message as Exclude<InviteCheck, 'ok'>] : 'เชื่อมไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
    setBusy(false);
  }

  async function share() {
    if (!invite) return;
    const url = joinUrl(invite.code);
    if (navigator.share) { try { await navigator.share({ title: 'FanFlow', text: `มาจับคู่กันใน FanFlow โค้ด ${formatCode(invite.code)}`, url }); } catch { /* cancelled */ } }
    else { await navigator.clipboard.writeText(url).catch(() => {}); toast('คัดลอกลิงก์แล้ว'); }
  }

  return (
    <>
      <PageHeader title="จับคู่กับแฟน" sub="ส่งโค้ดให้แฟน หรือให้แฟนสแกน QR — โค้ดหมดอายุใน 24 ชม." />
      <Card className="grid justify-items-center gap-3 py-6">
        {invite ? (
          <>
            {qr && <img src={qr} alt="QR สำหรับจับคู่" className="h-40 w-40 rounded-2xl bg-white p-2" />}
            <p className="text-3xl font-bold tracking-[.2em]">{formatCode(invite.code)}</p>
            <Button className="w-full" onClick={share}><Share2 size={18} /> แชร์ลิงก์เชิญ</Button>
          </>
        ) : (
          <Button className="w-full" disabled={busy} onClick={makeInvite}>สร้างโค้ดเชิญ</Button>
        )}
      </Card>
      <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />หรือ<span className="h-px flex-1 bg-line" /></div>
      <Card className="grid gap-3">
        <Field label="มีโค้ดจากแฟนแล้ว?">
          <input className={`${inputCls} text-center text-xl font-bold tracking-[.2em] uppercase`} maxLength={8} value={input} onChange={(e) => setInput(e.target.value)} placeholder="XXXX·XX" autoCapitalize="characters" autoComplete="off" />
        </Field>
        {err && <p role="alert" className="text-sm text-warn">{err}</p>}
        <Button disabled={busy} onClick={redeem}>เชื่อมต่อ</Button>
      </Card>
    </>
  );
}
