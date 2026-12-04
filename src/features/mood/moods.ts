/** Mood emoji ("ตอนนี้เรารู้สึก"): the 12 moods, their default emoji and motion. Pure; no Firebase. */

export type MoodAnim = 'hop' | 'beat' | 'sway' | 'jump' | 'rumble' | 'droop' | 'shake' | 'huff' | 'tilt';
export type FxMotion = 'up' | 'down' | 'twinkle' | 'pulse';
export type MoodDef = { id: string; th: string; emoji: string; anim: MoodAnim; fx: [string, FxMotion] };

export const MOODS: readonly MoodDef[] = [
  { id: 'happy', th: 'สดใส', emoji: '😊', anim: 'hop', fx: ['✨', 'up'] },
  { id: 'love', th: 'รักนะ', emoji: '🥰', anim: 'beat', fx: ['💕', 'up'] },
  { id: 'miss', th: 'คิดถึง', emoji: '🥺', anim: 'sway', fx: ['💗', 'up'] },
  { id: 'hug', th: 'อยากกอด', emoji: '🤗', anim: 'hop', fx: ['💞', 'up'] },
  { id: 'excited', th: 'ตื่นเต้น', emoji: '🤩', anim: 'jump', fx: ['⭐', 'twinkle'] },
  { id: 'hungry', th: 'หิว', emoji: '🤤', anim: 'rumble', fx: ['🍜', 'up'] },
  { id: 'sleepy', th: 'ง่วง', emoji: '😴', anim: 'sway', fx: ['💤', 'up'] },
  { id: 'tired', th: 'เหนื่อย', emoji: '😮‍💨', anim: 'droop', fx: ['💦', 'down'] },
  { id: 'stressed', th: 'เครียด', emoji: '😵‍💫', anim: 'shake', fx: ['💫', 'twinkle'] },
  { id: 'sulky', th: 'งอน', emoji: '😤', anim: 'huff', fx: ['💢', 'pulse'] },
  { id: 'sad', th: 'เศร้า', emoji: '😢', anim: 'droop', fx: ['💧', 'down'] },
  { id: 'busy', th: 'ยุ่งอยู่', emoji: '💻', anim: 'tilt', fx: ['⏳', 'twinkle'] },
];

/** Emoji people can swap in for a mood. */
export const EMOJI_PALETTE: readonly string[] = [
  '😊', '😄', '🥰', '😍', '🥺', '🤗', '🤩', '🥳', '🤤', '😋', '😴', '🥱', '😮‍💨', '😩', '😵‍💫', '🤯',
  '😤', '😠', '😢', '😭', '💻', '📚', '🐱', '🐶', '🐻', '🐰', '🌸', '🍓', '☕', '🎮', '💪', '🙈',
];

export const NOTE_MAX = 40;
export const STALE_MS = 24 * 3600_000;

/** What is stored on the couple doc under moods.{uid}. */
export type MoodEntry = { m: string; e: string; note: string; at: number };

export const moodDef = (id: string): MoodDef | undefined => MOODS.find((x) => x.id === id);

/** The emoji this person uses for a mood: their own pick if it's from the palette, else the default. */
export function emojiFor(id: string, custom: Record<string, string> | undefined): string {
  const pick = custom?.[id];
  return pick && EMOJI_PALETTE.includes(pick) ? pick : moodDef(id)?.emoji ?? '🙂';
}

/** Builds the entry to save; trims the note and cuts it to NOTE_MAX characters (by code point). */
export function makeEntry(id: string, custom: Record<string, string> | undefined, note: string, now: number): MoodEntry {
  if (!moodDef(id)) throw new Error(`unknown mood ${id}`);
  return { m: id, e: emojiFor(id, custom), note: [...note.trim()].slice(0, NOTE_MAX).join(''), at: now };
}

/** Reads an entry off the couple doc; anything malformed counts as "no mood yet". */
export function readEntry(raw: unknown): (MoodEntry & { def: MoodDef }) | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const def = typeof r.m === 'string' ? moodDef(r.m) : undefined;
  if (!def) return null;
  return {
    def, m: def.id,
    e: typeof r.e === 'string' && r.e ? r.e : def.emoji,
    note: typeof r.note === 'string' ? r.note : '',
    at: typeof r.at === 'number' ? r.at : 0,
  };
}

export const isStale = (at: number, now: number) => now - at > STALE_MS;

/** "เมื่อกี้", "5 นาทีที่แล้ว", "3 ชม.ที่แล้ว", "2 วันที่แล้ว". */
export function agoTh(at: number, now: number): string {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return 'เมื่อกี้';
  if (min < 60) return `${min} นาทีที่แล้ว`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} ชม.ที่แล้ว`;
  return `${Math.floor(h / 24)} วันที่แล้ว`;
}
