import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import { keyOf, today } from '../../lib/dates';
import { Button, Card, PageHeader } from '../../ui/primitives';
import { useCycle } from './CycleProvider';
import { CycleCalendar } from './CycleCalendar';
import { CycleStatusCard } from './CycleStatusCard';
import { LogSheet } from './LogSheet';

export function CyclePage() {
  const { model, migrationBlocked, retryMigration } = useCycle();
  const [open, setOpen] = useState<string | null>(null);
  const tk = keyOf(today());

  return (
    <>
      <PageHeader title="รอบเดือน" right={<Link to="/cycle/stats" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card" aria-label="สถิติ"><BarChart3 size={20} /></Link>} />
      {migrationBlocked && (
        <Card className="grid gap-2">
          <p className="text-sm">กำลังตรวจข้อมูลรอบเดือนเดิมของคุณ ต้องออนไลน์ก่อนถึงจะบันทึกได้</p>
          <Button variant="ghost" onClick={retryMigration}>ลองอีกครั้ง</Button>
        </Card>
      )}
      <CycleStatusCard onLog={migrationBlocked ? undefined : () => setOpen(tk)} />
      <CycleCalendar onPick={setOpen} />
      <p className="text-center text-xs text-muted">การคาดการณ์เป็นค่าประมาณ ไม่ใช่วิธีคุมกำเนิด</p>
      <LogSheet dayKey={open} onClose={() => setOpen(null)} />
      {!model.lastPeriod && !migrationBlocked && <Button onClick={() => setOpen(tk)}>บันทึกวันนี้</Button>}
    </>
  );
}
