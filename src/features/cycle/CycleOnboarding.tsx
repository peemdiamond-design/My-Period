import { useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { shouldAskCycle } from '../auth/profile';
import { profileRepo } from '../auth/profileRepo';
import { Button, Sheet } from '../../ui/primitives';

/** Asks a new user once whether they want period tracking. Closing the sheet counts as "not now". */
export function CycleOnboarding() {
  const { user, profile } = useAuth();
  const [done, setDone] = useState(false);
  if (!user || !profile || done || !shouldAskCycle(profile)) return null;

  function answer(track: boolean) {
    setDone(true);
    void profileRepo.update(user!.uid, track ? { cycleEnabled: true, cycleAsked: true } : { cycleAsked: true });
  }

  return (
    <Sheet open onClose={() => answer(false)} title="อยากติดตามรอบเดือนในแอปนี้ไหม?"
      footer={<div className="grid w-full gap-2"><Button onClick={() => answer(true)}>ติดตามรอบเดือน</Button><Button variant="ghost" onClick={() => answer(false)}>ไม่ใช้</Button></div>}>
      <div className="grid gap-2 text-sm">
        <p>บันทึกประจำเดือน คาดการณ์รอบถัดไป และดูสถิติของตัวเอง</p>
        <p className="text-muted">แฟนจะเห็นแค่สรุปตามระดับที่คุณเลือกแชร์ เปลี่ยนใจได้ทุกเมื่อที่หน้า "ฉัน"</p>
      </div>
    </Sheet>
  );
}
