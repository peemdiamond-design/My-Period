import { PageSkeleton } from '../../ui/primitives';
import { useEffect, useState } from 'react';
import { Card } from '../../ui/primitives';
import { adminRepo, STATS_WORKFLOW_URL } from './adminRepo';
import type { DayStat, Stats } from './model';
import { fmt, Spark, Stat, when } from './ui';

export function OverviewTab() {
  const [s, setS] = useState<Stats | null | undefined>(undefined);
  const [days, setDays] = useState<DayStat[]>([]);
  useEffect(() => adminRepo.watchStats(setS), []);
  useEffect(() => { adminRepo.days().then(setDays).catch(() => setDays([])); }, [s?.updatedAt]);
  if (s === undefined) return <PageSkeleton />;
  if (!s) return <Card><p>ยังไม่มีสถิติ — รัน <a className="font-bold text-accent underline" href={STATS_WORKFLOW_URL} target="_blank" rel="noreferrer">Admin stats</a> ใน GitHub หนึ่งครั้ง</p></Card>;
  const builds = Object.entries(s.builds ?? {}).sort((a, b) => Number(b[0]) - Number(a[0])).slice(0, 4);
  return (
    <div className="grid gap-3">
      <p className="text-xs text-muted">อัปเดตล่าสุด {when(s.updatedAt)}</p>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="ผู้ใช้ทั้งหมด" value={fmt(s.users)} sub={`ใหม่ 7 วัน +${fmt(s.newUsers7d)}`} />
        <Stat label="คู่ที่ใช้งาน" value={fmt(s.couplesActive)} sub={`เลิกจับคู่ ${fmt(s.couplesEnded)}`} />
        <Stat label="ใช้วันนี้" value={fmt(s.dau)} sub={`7 วัน ${fmt(s.wau)} · 30 วัน ${fmt(s.mau)}`} />
        <Stat label="เปิดแจ้งเตือน" value={fmt(s.pushUsers)} sub="คน" />
      </div>
      <Card className="grid gap-1">
        <h3 className="text-sm font-bold">คนใช้ต่อวัน (30 วัน)</h3>
        <Spark values={days.map((d) => d.dau)} label="กราฟคนใช้ต่อวัน" />
        <h3 className="mt-2 text-sm font-bold">ผู้ใช้สะสม</h3>
        <Spark values={days.map((d) => d.users)} label="กราฟผู้ใช้สะสม" />
      </Card>
      <Card>
        <h3 className="mb-2 text-sm font-bold">การใช้ฟีเจอร์ (จำนวนรายการ ไม่มีเนื้อหา)</h3>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
          {([['ตารางในปฏิทิน', s.totals.busy], ['มาจากตารางเรียน', s.totals.timetableBusy], ['นัด', s.totals.appointments], ['เรื่องบ่น', s.totals.complaints], ['ข้อตกลง', s.totals.agreements], ['ขอบคุณ', s.totals.thanks], ['แชร์รอบเดือน', s.totals.cycleShares]] as const)
            .map(([k, v]) => <div key={k} className="flex justify-between border-b border-line py-1"><dt className="text-muted">{k}</dt><dd className="font-bold tabular-nums">{fmt(v)}</dd></div>)}
        </dl>
      </Card>
      {builds.length > 0 && (
        <Card>
          <h3 className="mb-2 text-sm font-bold">เวอร์ชันที่ใช้วันนี้</h3>
          {builds.map(([b, n]) => <p key={b} className="flex justify-between text-sm"><span className="text-muted">{when(Number(b))}</span><b>{fmt(n)} คน</b></p>)}
        </Card>
      )}
    </div>
  );
}
