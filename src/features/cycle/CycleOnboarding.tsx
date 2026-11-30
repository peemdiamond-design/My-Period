import { useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { shouldAskCycle } from '../auth/profile';
import { profileRepo } from '../auth/profileRepo';
import { Button, Sheet } from '../../ui/primitives';
import { cycleRepo, type ShareLevel } from './cycleRepo';

/** Asks a new user once whether they want period tracking. Closing the sheet counts as "not now". */
export function CycleOnboarding() {
  const { user, profile } = useAuth();
  const [done, setDone] = useState(false);
  if (!user || !profile || done || !shouldAskCycle(profile)) return null;

  function answer(share: ShareLevel | null) {
    setDone(true);
    if (share === null) { void profileRepo.update(user!.uid, { cycleAsked: true }); return; }
    void cycleRepo.updateSettings(user!.uid, { shareLevel: share });
    void profileRepo.update(user!.uid, { cycleEnabled: true, cycleAsked: true });
  }

  return (
    <Sheet open onClose={() => answer(null)} title="อยากติดตามรอบเดือนในแอปนี้ไหม?"
      footer={<div className="grid w-full gap-2">
        <Button onClick={() => answer('phase')}>ติดตาม และให้แฟนเห็นช่วงของรอบ</Button>
        <Button variant="ghost" onClick={() => answer('none')}>ติดตามแบบส่วนตัว</Button>
        <Button variant="ghost" className="border-transparent" onClick={() => answer(null)}>ไม่ใช้</Button>
      </div>}>
      <div className="grid gap-2 text-sm">
        <p>บันทึกประจำเดือน คาดการณ์รอบถัดไป และดูสถิติของตัวเอง</p>
        <p className="text-muted">ถ้าเลือกให้แฟนเห็น แฟนจะเห็นแค่ว่าอยู่ช่วงไหนของรอบ ไม่เห็นวันที่ บันทึก หรือข้อมูลส่วนตัวอื่น เปลี่ยนได้ทุกเมื่อที่หน้า "ฉัน"</p>
      </div>
    </Sheet>
  );
}
