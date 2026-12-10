import { PageSkeleton } from '../../ui/primitives';
import { useEffect, useState } from 'react';
import { Button, Card, Chip, Field, inputCls } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { configRepo } from './configRepo';
import type { AppConfig } from './model';
import { when } from './ui';

export function AnnounceTab({ uid }: { uid: string }) {
  const toast = useToast();
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [text, setText] = useState('');
  const [tone, setTone] = useState<'info' | 'warn'>('info');
  const [hours, setHours] = useState(0);
  const [mOn, setMOn] = useState(false);
  const [mMsg, setMMsg] = useState('');
  useEffect(() => {
    configRepo.fetch().then((c) => {
      setCfg(c); setText(c.banner?.text ?? ''); setTone(c.banner?.tone ?? 'info'); setMOn(c.maintenance.on); setMMsg(c.maintenance.message);
    });
  }, []);
  if (!cfg) return <PageSkeleton />;

  async function save(next: AppConfig, msg: string) {
    if (next.maintenance.on && !cfg!.maintenance.on && !confirm('เปิดโหมดปิดปรับปรุง? ผู้ใช้ทุกคนจะใช้แอปไม่ได้จนกว่าจะปิด')) return;
    try { await configRepo.save(next, uid); setCfg(next); toast(msg); } catch { toast('บันทึกไม่สำเร็จ'); }
  }
  const banner = text.trim() ? { text: text.trim(), tone, until: hours ? Date.now() + hours * 3600_000 : null } : null;

  return (
    <div className="grid gap-3">
      <Card className="grid gap-3">
        <h3 className="font-bold">แบนเนอร์ประกาศ</h3>
        <Field label="ข้อความ (เว้นว่าง = ไม่แสดง)"><input className={inputCls} maxLength={140} value={text} onChange={(e) => setText(e.target.value)} placeholder="เช่น ฟีเจอร์ใหม่: วางตารางจาก reg ได้แล้ว" /></Field>
        <div className="flex flex-wrap gap-2">
          <Chip selected={tone === 'info'} onClick={() => setTone('info')}>ข่าวทั่วไป</Chip>
          <Chip selected={tone === 'warn'} onClick={() => setTone('warn')}>เตือน</Chip>
          {[0, 24, 72].map((h) => <Chip key={h} selected={hours === h} onClick={() => setHours(h)}>{h ? `${h / 24} วัน` : 'ไม่หมดอายุ'}</Chip>)}
        </div>
        {cfg.banner && <p className="text-xs text-muted">ตอนนี้: “{cfg.banner.text}” {cfg.banner.until ? `ถึง ${when(cfg.banner.until)}` : ''}</p>}
        <Button onClick={() => save({ ...cfg, banner }, banner ? 'ประกาศแล้ว' : 'เอาแบนเนอร์ออกแล้ว')}>บันทึกแบนเนอร์</Button>
      </Card>

      <Card className="grid gap-3">
        <h3 className="font-bold">ปิดปรับปรุง</h3>
        <p className="text-sm text-muted">ผู้ใช้ทุกคนจะเห็นหน้าปิดปรับปรุงแทนแอป ยกเว้นแอดมิน</p>
        <div className="flex gap-2"><Chip selected={!mOn} onClick={() => setMOn(false)}>ปิด</Chip><Chip selected={mOn} onClick={() => setMOn(true)}>เปิด</Chip></div>
        <Field label="ข้อความ"><input className={inputCls} maxLength={140} value={mMsg} onChange={(e) => setMMsg(e.target.value)} placeholder="เช่น กลับมา 22:00 น." /></Field>
        <Button variant={mOn ? 'danger' : 'primary'} onClick={() => save({ ...cfg, maintenance: { on: mOn, message: mMsg.trim() } }, mOn ? 'เปิดโหมดปิดปรับปรุงแล้ว' : 'ปิดโหมดปิดปรับปรุงแล้ว')}>บันทึก</Button>
      </Card>

      <Card className="grid gap-2">
        <h3 className="font-bold">บังคับอัปเดตแอป</h3>
        <p className="text-sm text-muted">เครื่องที่ยังใช้เวอร์ชันเก่ากว่าตอนนี้จะรีโหลดเป็นเวอร์ชันล่าสุดครั้งหนึ่ง</p>
        <p className="text-xs text-muted">เวอร์ชันที่บังคับอยู่: {cfg.minBuild ? when(cfg.minBuild) : 'ไม่ได้บังคับ'} · เวอร์ชันของเครื่องนี้: {when(__APP_BUILD__)}</p>
        <Button variant="ghost" disabled={!__APP_BUILD__} onClick={() => save({ ...cfg, minBuild: __APP_BUILD__ }, 'ทุกเครื่องจะอัปเดตเป็นเวอร์ชันนี้')}>ให้ทุกเครื่องใช้เวอร์ชันนี้</Button>
      </Card>
    </div>
  );
}
