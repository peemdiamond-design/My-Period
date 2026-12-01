import { useEffect, useState } from 'react';
import { Card, Pill } from '../../ui/primitives';
import { adminRepo, STATS_WORKFLOW_URL } from './adminRepo';
import { LIMITS, NOTIFIER_LAG_ALERT_MS, type Health } from './model';
import { fmt, Stat, when } from './ui';

const USAGE_TH = { reads: 'อ่าน', writes: 'เขียน', deletes: 'ลบ' } as const;
const ALERT_TH: Record<string, string> = { reads: 'อ่านเกิน 70% ของโควตาวันนี้', writes: 'เขียนเกิน 70% ของโควตาวันนี้', deletes: 'ลบเกิน 70% ของโควตาวันนี้', notifier: 'ระบบแจ้งเตือนไม่ได้รันเกิน 1 ชั่วโมง' };

export function SystemTab() {
  const [h, setH] = useState<Health | null | undefined>(undefined);
  const [log, setLog] = useState<{ id: string; by: string; action: string; at: number; via?: string }[]>([]);
  useEffect(() => adminRepo.watchHealth(setH), []);
  useEffect(() => adminRepo.watchLog(setLog), []);
  if (h === undefined) return <p className="text-muted">กำลังโหลด…</p>;
  const lag = h?.notifierLastRun ? Date.now() - h.notifierLastRun : null;
  return (
    <div className="grid gap-3">
      {!h ? <Card><p>ยังไม่มีข้อมูลระบบ — รัน <a className="font-bold text-accent underline" href={STATS_WORKFLOW_URL} target="_blank" rel="noreferrer">Admin stats</a> หนึ่งครั้ง</p></Card> : (
        <>
          <p className="text-xs text-muted">ตรวจล่าสุด {when(h.updatedAt)}</p>
          {h.alerts.length > 0 && (
            <Card className="grid gap-1 border-warn">
              <b className="text-warn">ต้องดู</b>
              {h.alerts.map((a) => <p key={a} className="text-sm">• {ALERT_TH[a] ?? a}</p>)}
            </Card>
          )}
          <Card className="grid gap-2">
            <h3 className="text-sm font-bold">โควตา Firestore วันนี้ (แพลนฟรี)</h3>
            {h.usage ? (
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(LIMITS) as (keyof typeof LIMITS)[]).map((k) => {
                  const pct = Math.round((h.usage![k] / LIMITS[k]) * 100);
                  return <Stat key={k} label={USAGE_TH[k]} value={`${pct}%`} sub={`${fmt(h.usage![k])} / ${fmt(LIMITS[k])}`} tone={pct >= 70 ? 'warn' : undefined} />;
                })}
              </div>
            ) : <p className="text-sm text-muted">ยังอ่านโควตาไม่ได้: {h.usageError ?? 'ยังไม่ได้เปิดสิทธิ์อ่าน Monitoring'}</p>}
          </Card>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="แจ้งเตือนรันล่าสุด" value={when(h.notifierLastRun)} sub={lag !== null ? `${Math.round(lag / 60000)} นาทีที่แล้ว` : undefined} tone={lag !== null && lag > NOTIFIER_LAG_ALERT_MS ? 'warn' : undefined} />
            <Stat label="ช่วยผู้ใช้รันล่าสุด" value={when(h.supportLastRun)} />
          </div>
          <Card className="grid gap-1">
            <h3 className="mb-1 text-sm font-bold">GitHub Actions ล่าสุด</h3>
            {h.runs.length === 0 && <p className="text-sm text-muted">ไม่มีข้อมูล</p>}
            {h.runs.map((r) => (
              <a key={r.url} href={r.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 border-b border-line py-1.5 text-sm last:border-0">
                <span className="truncate">{r.name}</span>
                <span className="flex shrink-0 items-center gap-2"><span className="text-xs text-muted">{when(r.at)}</span>
                  <Pill tone={r.conclusion === 'success' ? 'ok' : r.conclusion ? 'warn' : 'accent'}>{r.conclusion ?? r.status}</Pill></span>
              </a>
            ))}
          </Card>
        </>
      )}
      <Card className="grid gap-1">
        <h3 className="mb-1 text-sm font-bold">บันทึกการกระทำของแอดมิน</h3>
        {log.length === 0 && <p className="text-sm text-muted">ยังไม่มี</p>}
        {log.map((l) => <p key={l.id} className="flex justify-between gap-2 text-sm"><span>{l.action}</span><span className="text-xs text-muted">{when(l.at)} · {l.via ?? 'job'}</span></p>)}
      </Card>
    </div>
  );
}
