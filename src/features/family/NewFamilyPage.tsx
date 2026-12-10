import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { normalizeCode } from '../couple/inviteCode';
import { Button, Card, Field, inputCls, PageHeader } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { FamilyJoinError, familyRepo, JOIN_ERROR_TH } from './familyRepo';
import { saveMode, useFamilies } from './FamilyProvider';
import { MAX_FAMILIES, NAME_MAX } from './model';

/** Create a family, or join one with a code (also /fjoin/:code). */
export function NewFamilyPage() {
  const { code: urlCode } = useParams();
  const { user, profile } = useAuth();
  const { families } = useFamilies();
  const nav = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [code, setCode] = useState(urlCode ?? '');
  const [busy, setBusy] = useState(false);
  if (!user || !profile) return null;
  const full = families.length >= MAX_FAMILIES;

  const go = (fid: string) => { saveMode(fid); nav(`/f/${fid}`, { replace: true }); };
  const create = async () => {
    setBusy(true);
    try { go(await familyRepo.create(user.uid, name, profile.nickname, profile.photoURL)); }
    catch (e) { console.warn(e); toast('สร้างบ้านไม่สำเร็จ ลองใหม่อีกครั้ง'); } finally { setBusy(false); }
  };
  const join = async () => {
    setBusy(true);
    try { go(await familyRepo.join(normalizeCode(code), { uid: user.uid, name: profile.nickname, photo: profile.photoURL })); toast('เข้าบ้านแล้ว 🏠'); }
    catch (e) { toast(e instanceof FamilyJoinError ? JOIN_ERROR_TH[e.message] ?? 'เข้าบ้านไม่สำเร็จ' : 'เข้าบ้านไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    finally { setBusy(false); }
  };

  return (
    <div className="mode-family grid gap-4">
      <PageHeader title="บ้านเรา" sub="โหมดครอบครัว ใช้พร้อมกับโหมดแฟนได้ ข้อมูลแยกกัน" />
      {full && <Card className="text-sm">อยู่ได้สูงสุด {MAX_FAMILIES} บ้าน ออกจากบ้านเดิมก่อนถึงจะสร้างหรือเข้าบ้านใหม่ได้</Card>}
      <Card className="grid gap-3">
        <p className="font-bold">ได้โค้ดจากคนในบ้าน</p>
        <Field label="โค้ดเชิญ"><input className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} placeholder="เช่น 7K2Q·M9" autoCapitalize="characters" /></Field>
        <Button disabled={full || busy || normalizeCode(code).length < 6} onClick={() => void join()}>เข้าบ้าน</Button>
      </Card>
      <Card className="grid gap-3">
        <p className="font-bold">สร้างบ้านใหม่</p>
        <Field label="ชื่อบ้าน" hint="เช่น บ้านพงษ์เพชร · บ้านยาย"><input className={inputCls} value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="บ้านเรา" /></Field>
        <Button variant="ghost" disabled={full || busy} onClick={() => void create()}>สร้างบ้าน</Button>
        <p className="text-xs text-muted">คุณจะเป็นผู้ดูแลบ้าน ชวนสมาชิกได้สูงสุด 8 คน ของในโหมดแฟน (กล่องบ่น ข้อตกลง รอบเดือน) จะไม่โผล่ในบ้าน</p>
      </Card>
    </div>
  );
}
