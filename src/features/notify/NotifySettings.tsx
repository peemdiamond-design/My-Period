import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { profileRepo } from '../auth/profileRepo';
import { Switch } from '../cycle/LogSheet';
import { Card } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { DEFAULT_PREFS, type Prefs } from './events';
import { disablePush, enablePush, pushSupport, thisDeviceOn, type PushSupport } from './push';

function Row({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
      <div><p className="font-semibold">{title}</p>{sub && <p className="text-xs text-muted">{sub}</p>}</div>
      {children}
    </div>
  );
}

/** Me → การแจ้งเตือน. Device opt-in plus per-category choices stored on the profile. */
export function NotifySettings() {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [on, setOn] = useState(thisDeviceOn());
  const [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; void pushSupport().then((s) => live && setSupport(s)); return () => { live = false; }; }, []);
  if (!user || !profile || support === null || support === 'not-configured') return null;

  const prefs: Prefs = { ...DEFAULT_PREFS, ...(profile.notify ?? {}) };
  const set = (k: keyof Prefs) => profileRepo.update(user.uid, { notify: { ...prefs, [k]: !prefs[k] } });

  async function toggleDevice() {
    setBusy(true);
    try {
      if (on) { await disablePush(user!.uid); setOn(false); toast('ปิดการแจ้งเตือนบนเครื่องนี้แล้ว'); }
      else if ((await enablePush(user!.uid)) === 'on') { setOn(true); toast('เปิดการแจ้งเตือนแล้ว'); }
      else toast('เบราว์เซอร์ไม่อนุญาต เปิดได้ที่การตั้งค่าของเบราว์เซอร์');
    } catch { toast('เปิดการแจ้งเตือนไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    setBusy(false);
  }

  return (
    <Card>
      <h2 className="mb-1 font-bold">การแจ้งเตือน</h2>
      {support === 'ios-needs-install' && (
        <p className="py-2 text-sm text-muted">บน iPhone ต้องติดตั้งแอปก่อน: กดปุ่มแชร์ใน Safari → “เพิ่มไปยังหน้าจอโฮม” แล้วเปิด WeFlow จากไอคอนบนหน้าจอโฮม (iOS 16.4 ขึ้นไป)</p>
      )}
      {support === 'unsupported' && <p className="py-2 text-sm text-muted">เบราว์เซอร์นี้ยังไม่รองรับการแจ้งเตือน ลองใช้ Chrome หรือติดตั้งแอปลงหน้าจอโฮม</p>}
      {support === 'ok' && (
        <>
          <Row title="แจ้งเตือนบนเครื่องนี้" sub="เปิดแยกกันในแต่ละเครื่อง">
            <Switch on={on} onToggle={() => { if (!busy) void toggleDevice(); }} label="แจ้งเตือนบนเครื่องนี้" />
          </Row>
          {on && (
            <>
              <Row title="นัด" sub="แฟนชวนนัด ตอบรับ เสนอเวลาใหม่"><Switch on={prefs.appts} onToggle={() => set('appts')} label="เตือนเรื่องนัด" /></Row>
              <Row title="เรื่องของเรา" sub="กล่องบ่น ข้อตกลง คำขอบคุณ"><Switch on={prefs.us} onToggle={() => set('us')} label="เตือนเรื่องของเรา" /></Row>
              <Row title="อารมณ์แฟน" sub="แฟนเปลี่ยนอีโมจิบอกอารมณ์ในหน้าหลัก"><Switch on={prefs.mood} onToggle={() => set('mood')} label="เตือนอารมณ์แฟน" /></Row>
              <p className="pt-3 text-xs font-bold text-muted">บ้านเรา (ทุกบ้านที่คุณอยู่)</p>
              <Row title="นัดครอบครัว" sub="มีคนชวน คนตอบนัด เตือนคืนก่อนวันนัด"><Switch on={prefs.fEvents} onToggle={() => set('fEvents')} label="เตือนนัดครอบครัว" /></Row>
              <Row title="งานบ้าน" sub="มีคนฝากงาน และรายการงานวันนี้ตอนเช้า"><Switch on={prefs.fChores} onToggle={() => set('fChores')} label="เตือนงานบ้าน" /></Row>
              <Row title="ซื้อของ" sub="มีคนถามว่าใครผ่านร้านบ้าง"><Switch on={prefs.fShopping} onToggle={() => set('fShopping')} label="เตือนซื้อของ" /></Row>
              <Row title="ของในบ้าน" sub="ตอนเช้า ถ้ามีของหมดอายุวันนี้หรือพรุ่งนี้"><Switch on={prefs.fPantry} onToggle={() => set('fPantry')} label="เตือนของใกล้หมดอายุ" /></Row>
              <Row title="ถึงบ้าน / ออกจากบ้าน" sub="คนในบ้านกดบอก"><Switch on={prefs.fPresence} onToggle={() => set('fPresence')} label="เตือนถึงบ้าน" /></Row>
              <Row title="วันสำคัญ" sub="ล่วงหน้า 3 วัน และในวันนั้น"><Switch on={prefs.fDates} onToggle={() => set('fDates')} label="เตือนวันสำคัญ" /></Row>
              <Row title="กระดานบ้าน" sub="กติกาใหม่ ข้อเสนอ คำขอบคุณถึงคุณ"><Switch on={prefs.fBoard} onToggle={() => set('fBoard')} label="เตือนกระดานบ้าน" /></Row>
              {profile.cycleEnabled && <Row title="เตือนรอบเดือน" sub="ก่อนถึงกำหนด 2 วัน และวันที่คาดว่ามา"><Switch on={prefs.cycle} onToggle={() => set('cycle')} label="เตือนรอบเดือน" /></Row>}
              <Row title="แสดงรายละเอียดบนหน้าจอล็อก" sub="ปิดไว้ = ขึ้นแค่ข้อความกลางๆ เช่น “พีมชวนนัด” · กล่องบ่นและรอบเดือนไม่แสดงเนื้อหาเสมอ">
                <Switch on={prefs.details} onToggle={() => set('details')} label="แสดงรายละเอียดบนหน้าจอล็อก" />
              </Row>
            </>
          )}
        </>
      )}
    </Card>
  );
}
