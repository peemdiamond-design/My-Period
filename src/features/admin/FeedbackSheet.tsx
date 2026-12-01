import { useState } from 'react';
import { Button, Chip, Field, inputCls, Sheet } from '../../ui/primitives';
import { FEEDBACK_MAX, sendFeedback } from './feedbackRepo';

export function FeedbackSheet({ uid, open, onClose, onSent, send = sendFeedback }: {
  uid: string; open: boolean; onClose: () => void; onSent: () => void; send?: typeof sendFeedback;
}) {
  const [kind, setKind] = useState<'bug' | 'idea'>('bug');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const t = text.trim();
  const ok = t.length > 0 && t.length <= FEEDBACK_MAX;
  async function submit() {
    if (!ok) return;
    setBusy(true);
    try { await send(uid, kind, t); setText(''); onSent(); } finally { setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="แจ้งปัญหา / เสนอไอเดีย"
      footer={<><span className="flex-1" /><Button variant="ghost" onClick={onClose}>ยกเลิก</Button><Button disabled={!ok || busy} onClick={submit}>ส่ง</Button></>}>
      <div className="flex gap-2">
        <Chip selected={kind === 'bug'} onClick={() => setKind('bug')}>🐞 เจอปัญหา</Chip>
        <Chip selected={kind === 'idea'} onClick={() => setKind('idea')}>💡 อยากให้มี</Chip>
      </div>
      <Field label="เล่าให้ฟังหน่อย" hint={`ทีมงานเห็นแค่ข้อความนี้ ไม่เห็นข้อมูลอื่นของคุณ · ${t.length}/${FEEDBACK_MAX}`}>
        <textarea className={`${inputCls} min-h-[120px] py-2`} value={text} maxLength={FEEDBACK_MAX} onChange={(e) => setText(e.target.value)}
          placeholder={kind === 'bug' ? 'เกิดอะไรขึ้น ตอนกดอะไร' : 'อยากให้แอปทำอะไรได้'} />
      </Field>
    </Sheet>
  );
}
