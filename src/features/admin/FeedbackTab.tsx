import { PageSkeleton } from '../../ui/primitives';
import { useEffect, useState } from 'react';
import { Button, Card, Chip, EmptyState, Pill } from '../../ui/primitives';
import { adminRepo } from './adminRepo';
import type { Feedback } from './model';
import { when } from './ui';

export function FeedbackTab() {
  const [rows, setRows] = useState<Feedback[] | null>(null);
  const [showDone, setShowDone] = useState(false);
  useEffect(() => adminRepo.watchFeedback(setRows), []);
  if (!rows) return <PageSkeleton />;
  const list = rows.filter((r) => showDone || r.status === 'new');
  return (
    <div className="grid gap-3">
      <div className="flex gap-2">
        <Chip selected={!showDone} onClick={() => setShowDone(false)}>ยังไม่ได้ดู ({rows.filter((r) => r.status === 'new').length})</Chip>
        <Chip selected={showDone} onClick={() => setShowDone(true)}>ทั้งหมด</Chip>
      </div>
      {list.length === 0 ? <EmptyState title="ยังไม่มีความคิดเห็นใหม่" /> : list.map((f) => (
        <Card key={f.id} className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <Pill tone={f.kind === 'bug' ? 'warn' : 'accent'}>{f.kind === 'bug' ? '🐞 ปัญหา' : '💡 ไอเดีย'}</Pill>
            <span className="text-xs text-muted">{when(f.createdAt)}</span>
          </div>
          <p className="whitespace-pre-wrap text-[15px]">{f.text}</p>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">ผู้ส่ง …{f.uid.slice(-6)}{f.appBuild ? ` · เวอร์ชัน ${when(f.appBuild)}` : ''}</span>
            <Button variant="ghost" className="min-h-[44px]" onClick={() => adminRepo.markFeedback(f.id, f.status === 'new' ? 'done' : 'new')}>{f.status === 'new' ? 'จัดการแล้ว' : 'ย้อนกลับ'}</Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
