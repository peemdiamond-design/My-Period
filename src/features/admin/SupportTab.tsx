import { Fragment, useEffect, useState } from 'react';
import { Button, Card, Field, inputCls, Pill } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { adminRepo, SUPPORT_WORKFLOW_URL } from './adminRepo';
import { ACTION_TH, ADMIN_ACTIONS, validateRequest, type AdminAction, type AdminRequest } from './model';
import { when } from './ui';

const STATUS_TH: Record<AdminRequest['status'], string> = { queued: 'รอรัน', done: 'เสร็จ', failed: 'ไม่สำเร็จ', refused: 'ถูกปฏิเสธ' };
const TONE: Record<AdminRequest['status'], 'accent' | 'ok' | 'warn'> = { queued: 'accent', done: 'ok', failed: 'warn', refused: 'warn' };

function Result({ r }: { r: Record<string, unknown> }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 rounded-xl bg-pill-bg p-2 text-xs">
      {Object.entries(r).map(([k, v]) => <Fragment key={k}><dt className="text-muted">{k}</dt><dd className="break-all font-semibold">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd></Fragment>)}
    </dl>
  );
}

export function SupportTab({ uid, queue = adminRepo.queue }: { uid: string; queue?: typeof adminRepo.queue }) {
  const toast = useToast();
  const [action, setAction] = useState<AdminAction>('lookup');
  const [target, setTarget] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [rows, setRows] = useState<(AdminRequest & { id: string })[]>([]);
  useEffect(() => adminRepo.watchRequests(setRows), []);
  const error = target ? validateRequest({ action, target, confirm: confirmText }) : null;
  const queued = rows.filter((r) => r.status === 'queued').length;

  async function submit() {
    const err = validateRequest({ action, target, confirm: confirmText });
    if (err) return toast(err);
    try { await queue(uid, action, target, action === 'deleteUser' ? confirmText : undefined); setTarget(''); setConfirmText(''); toast('เข้าคิวแล้ว กด Run workflow ใน GitHub'); }
    catch { toast('เข้าคิวไม่สำเร็จ'); }
  }

  return (
    <div className="grid gap-3">
      <Card className="grid gap-3">
        <h3 className="font-bold">สั่งงาน</h3>
        <Field label="คำสั่ง">
          <select className={inputCls} value={action} onChange={(e) => setAction(e.target.value as AdminAction)}>
            {ADMIN_ACTIONS.map((a) => <option key={a} value={a}>{ACTION_TH[a]}</option>)}
          </select>
        </Field>
        <Field label={action === 'unpair' ? 'รหัสคู่ (couple id)' : 'อีเมลผู้ใช้'}>
          <input className={inputCls} value={target} onChange={(e) => setTarget(e.target.value)} inputMode={action === 'unpair' ? 'text' : 'email'} autoCapitalize="off" />
        </Field>
        {action === 'deleteUser' && (
          <Field label="พิมพ์อีเมลซ้ำเพื่อยืนยัน" hint="ลบข้อมูลและบัญชีถาวร กู้คืนไม่ได้">
            <input className={inputCls} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoCapitalize="off" />
          </Field>
        )}
        {error && <p className="text-sm text-warn">{error}</p>}
        <Button variant={action === 'deleteUser' ? 'danger' : 'primary'} disabled={!target || !!error} onClick={submit}>เข้าคิว</Button>
      </Card>

      {queued > 0 && (
        <Card className="grid gap-2 border-accent">
          <p className="font-bold">มี {queued} คำสั่งรออยู่</p>
          <p className="text-sm text-muted">เปิด GitHub → กด <b>Run workflow</b> แล้วรอราว 1 นาที ผลจะขึ้นด้านล่างเอง</p>
          <a href={SUPPORT_WORKFLOW_URL} target="_blank" rel="noreferrer"><Button className="w-full">เปิด Admin support ใน GitHub</Button></a>
        </Card>
      )}

      <h3 className="mt-1 font-bold">คำสั่งล่าสุด</h3>
      {rows.length === 0 && <p className="text-sm text-muted">ยังไม่มี</p>}
      {rows.map((r) => (
        <Card key={r.id} className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <b className="text-sm">{ACTION_TH[r.action] ?? r.action}</b>
            <Pill tone={TONE[r.status]}>{STATUS_TH[r.status]}</Pill>
          </div>
          <p className="break-all text-sm">{r.target}</p>
          <p className="text-xs text-muted">สั่ง {when(r.createdAt)}{r.doneAt ? ` · เสร็จ ${when(r.doneAt)}` : ''}</p>
          {r.result && <Result r={r.result} />}
        </Card>
      ))}
    </div>
  );
}
