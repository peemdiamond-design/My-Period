import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { profileRepo } from '../auth/profileRepo';
import { useCouple } from '../couple/CoupleProvider';
import { coupleRepo } from '../couple/coupleRepo';
import { familyRepo } from '../family/familyRepo';
import { useFamilies } from '../family/FamilyProvider';
import { cx, inputCls, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { MoodEmoji } from './MoodEmoji';
import { agoTh, EMOJI_PALETTE, emojiFor, isStale, makeEntry, MOODS, NOTE_MAX, readEntry, type MoodEntry } from './moods';

/** Re-renders every minute so "5 นาทีที่แล้ว" and the 24 h fade stay current. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(t); }, []);
  return now;
}

export function Person({ name, entry, now, mine, onOpen }: {
  name: string; entry: ReturnType<typeof readEntry>; now: number; mine?: boolean; onOpen?: () => void;
}) {
  const stale = !!entry && isStale(entry.at, now);
  const body = (
    <>
      <span className="relative whitespace-nowrap rounded-2xl bg-card px-3 py-0.5 text-sm font-bold shadow-card">
        {entry ? entry.def.th : mine ? 'ยังไม่ได้บอก' : 'ยังไม่บอก'}
      </span>
      {entry
        // Keyed by time so a new mood pops in.
        ? <span key={entry.at} className="mood-pop"><MoodEmoji def={entry.def} emoji={entry.e} stale={stale} label={`${name} ${entry.def.th}`} /></span>
        : <span className="mood-emo text-6xl opacity-30" aria-hidden><span className="face">🙂</span></span>}
      <span className="font-bold">{name}</span>
      {entry?.note && <span className="max-w-[10rem] break-words rounded-xl bg-card px-2.5 py-1 text-center text-xs shadow-card">{entry.note}</span>}
      {entry && (stale || !mine) && <span className="text-[11px] text-muted">{agoTh(entry.at, now)}</span>}
      {mine && <span className="text-[11px] font-semibold text-accent">แตะเพื่อเปลี่ยน</span>}
    </>
  );
  return mine
    ? <button type="button" onClick={onOpen} aria-label="เปลี่ยนอารมณ์ของฉัน" className="flex flex-col items-center gap-1 rounded-2xl p-1 transition active:scale-[.98]">{body}</button>
    : <div className="flex flex-col items-center gap-1 p-1">{body}</div>;
}

/** Home: "ตอนนี้เรารู้สึก" — both partners' mood emoji, live from the couple doc. */
export function MoodCard() {
  const { user, profile } = useAuth();
  const { couple, partnerId, partnerName } = useCouple();
  const now = useNow();
  const [open, setOpen] = useState(false);
  if (!user || !profile || !couple || !partnerId) return null;
  const mine = readEntry(couple.moods?.[user.uid]);
  const theirs = readEntry(couple.moods?.[partnerId]);
  return (
    <section aria-label="ตอนนี้เรารู้สึก" className="rounded-[26px] border border-line bg-[linear-gradient(160deg,rgba(255,138,155,.12),rgba(155,140,255,.12))] p-4">
      <p className="text-sm font-semibold text-muted">ตอนนี้เรารู้สึก</p>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Person name={profile.nickname} entry={mine} now={now} mine onOpen={() => setOpen(true)} />
        <Person name={partnerName} entry={theirs} now={now} />
      </div>
      <MoodSheet open={open} onClose={() => setOpen(false)} currentRaw={couple.moods?.[user.uid]} target={{ kind: 'couple', id: couple.id }} />
    </section>
  );
}

export type MoodTarget = { kind: 'couple' | 'family'; id: string };

/** Writes my mood to one group, or to every group I'm in (couple + families). */
export function useMoodWriter() {
  const { user } = useAuth();
  const { couple } = useCouple();
  const { families } = useFamilies();
  return async (target: MoodTarget, entry: MoodEntry, everywhere: boolean) => {
    if (!user) return;
    const all: MoodTarget[] = everywhere
      ? [...(couple ? [{ kind: 'couple' as const, id: couple.id }] : []), ...families.map((f) => ({ kind: 'family' as const, id: f.id }))]
      : [target];
    if (!all.some((t) => t.kind === target.kind && t.id === target.id)) all.push(target);
    await Promise.all(all.map((t) => (t.kind === 'couple' ? coupleRepo.setMyMood(t.id, user.uid, entry) : familyRepo.setMyMood(t.id, user.uid, entry))));
  };
}

export function MoodSheet({ open, onClose, currentRaw, target }: { open: boolean; onClose: () => void; currentRaw: unknown; target: MoodTarget }) {
  const { user, profile } = useAuth();
  const { couple } = useCouple();
  const { families } = useFamilies();
  const write = useMoodWriter();
  const toast = useToast();
  const cur0 = readEntry(currentRaw);
  const current = cur0?.m ?? null, savedNote = cur0?.note ?? '';
  const [tab, setTab] = useState<'mood' | 'emoji'>('mood');
  const [note, setNote] = useState(savedNote);
  const [editing, setEditing] = useState<string | null>(null);
  const groups = (couple ? 1 : 0) + families.length;
  const [everywhere, setEverywhere] = useState(true);
  useEffect(() => { if (open) { setNote(savedNote); setTab('mood'); setEditing(null); } }, [open, savedNote]);
  if (!user || !profile) return null;
  const custom = profile.moodEmoji ?? {};

  const pick = async (id: string) => {
    try {
      await write(target, makeEntry(id, custom, note, Date.now()), groups > 1 && everywhere);
      onClose();
    } catch { toast('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  };
  const swap = async (id: string, emoji: string | null) => {
    const next = { ...custom };
    if (emoji) next[id] = emoji; else delete next[id];
    try {
      await profileRepo.update(user.uid, { moodEmoji: next });
      // Showing this mood right now? Update it so others see the new emoji too (same time, no new push).
      const cur = readEntry(currentRaw);
      if (cur?.m === id) await write(target, { m: cur.m, e: emojiFor(id, next), note: cur.note, at: cur.at }, false);
    } catch { toast('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  };

  return (
    <Sheet open={open} onClose={onClose} title="ตอนนี้รู้สึกยังไง">
      <div className="grid grid-cols-2 gap-2" role="tablist">
        {(['mood', 'emoji'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={cx('min-h-[44px] rounded-xl border text-sm font-bold', tab === t ? 'border-accent bg-accent text-on-accent' : 'border-line bg-card text-muted')}>
            {t === 'mood' ? 'เลือกอารมณ์' : 'แต่งเอง'}
          </button>
        ))}
      </div>
      {tab === 'mood' ? (
        <>
          <input className={inputCls} value={note} maxLength={NOTE_MAX * 2} onChange={(e) => setNote(e.target.value)}
            placeholder="อยากบอกอะไรไหม (ไม่ใส่ก็ได้)" aria-label="ข้อความสั้นๆ" />
          <div className="grid grid-cols-4 gap-2">
            {MOODS.map((m) => (
              <button key={m.id} type="button" onClick={() => void pick(m.id)} aria-pressed={current === m.id}
                className={cx('flex flex-col items-center rounded-2xl border py-1.5 text-xs font-semibold', current === m.id ? 'border-accent bg-pill-bg' : 'border-line bg-card')}>
                <span className="text-3xl leading-tight" aria-hidden>{emojiFor(m.id, custom)}</span>{m.th}
              </button>
            ))}
          </div>
          {groups > 1 && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
              ใช้อารมณ์นี้กับทุกโหมด (แฟนและบ้าน)
            </label>
          )}
          <p className="text-xs text-muted">แตะอารมณ์เพื่อบันทึก {target.kind === 'couple' ? 'แฟน' : 'คนในบ้าน'}จะเห็นทันที และได้แจ้งเตือนถ้าเปิดไว้</p>
        </>
      ) : (
        <div className="grid gap-2">
          <p className="text-xs text-muted">เปลี่ยนอีโมจิของแต่ละอารมณ์ ท่าขยับยังเป็นของอารมณ์เดิม</p>
          {MOODS.map((m) => (
            <div key={m.id}>
              <button type="button" onClick={() => setEditing(editing === m.id ? null : m.id)} aria-expanded={editing === m.id}
                className={cx('flex w-full items-center gap-3 rounded-xl border bg-card px-3 py-1.5 text-left text-sm', editing === m.id ? 'border-accent' : 'border-line')}>
                <span className="text-2xl" aria-hidden>{emojiFor(m.id, custom)}</span>{m.th}
                <span className="ml-auto text-xs font-bold text-accent">{custom[m.id] ? 'แต่งแล้ว · ' : ''}เปลี่ยน</span>
              </button>
              {editing === m.id && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 rounded-xl bg-pill-bg p-2">
                  {EMOJI_PALETTE.map((e) => (
                    <button key={e} type="button" onClick={() => void swap(m.id, e)} aria-label={`ใช้ ${e}`} aria-pressed={emojiFor(m.id, custom) === e}
                      className={cx('grid h-10 w-10 place-items-center rounded-lg bg-card text-2xl', emojiFor(m.id, custom) === e && 'ring-2 ring-accent')}>{e}</button>
                  ))}
                  <button type="button" onClick={() => void swap(m.id, null)} className="h-10 rounded-lg bg-card px-3 text-xs font-semibold">ค่าเริ่มต้น {m.emoji}</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}
