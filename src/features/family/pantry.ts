import { addDaysKey } from '../../lib/dates';

/** Where an item is kept. */
export type Place = 'fridge' | 'freezer' | 'pantry' | 'bath' | 'other';
export const PLACES: Place[] = ['fridge', 'freezer', 'pantry', 'bath', 'other'];
export const PLACE_TH: Record<Place, string> = { fridge: 'ตู้เย็น', freezer: 'ช่องฟรีซ', pantry: 'ตู้กับข้าว', bath: 'ห้องน้ำ', other: 'อื่นๆ' };

/** What kind of thing it is. */
export type Cat = 'food' | 'fresh' | 'drink' | 'seasoning' | 'snack' | 'household' | 'personal' | 'medicine' | 'other';
export const CATS: Cat[] = ['food', 'fresh', 'drink', 'seasoning', 'snack', 'household', 'personal', 'medicine', 'other'];
export const CAT_TH: Record<Cat, string> = {
  food: 'อาหารแห้ง', fresh: 'ของสด', drink: 'เครื่องดื่ม', seasoning: 'เครื่องปรุง', snack: 'ขนม',
  household: 'ของใช้ในบ้าน', personal: 'ของใช้ส่วนตัว', medicine: 'ยา', other: 'อื่นๆ',
};

export type PantryItem = {
  id: string;
  name: string;
  qty: number;
  unit: string;
  place: Place;
  cat: Cat;
  /** Day key (YYYY-MM-DD) of the earliest expiry among what's left, if it expires. */
  expiry?: string;
  /** Add to the shopping list when qty drops to this or below (0 = never). */
  low: number;
  by: string;
  updatedBy?: string;
  updatedAt: number;
};

export const MAX_QTY = 9999;
export const NAME_MAX = 40;
export const UNIT_MAX = 12;

type Preset = { words: string[]; unit: string; place: Place; cat: Cat; days?: number; low: number };
/** Common household items: typing one of these fills in unit, place, shelf life and a low-stock level. */
const PRESETS: Preset[] = [
  { words: ['ไข่'], unit: 'ฟอง', cat: 'fresh', place: 'fridge', days: 21, low: 3 },
  { words: ['นม'], unit: 'กล่อง', cat: 'drink', place: 'fridge', days: 7, low: 1 },
  { words: ['โยเกิร์ต'], unit: 'ถ้วย', cat: 'fresh', place: 'fridge', days: 14, low: 1 },
  { words: ['ขนมปัง'], unit: 'แถว', cat: 'food', place: 'pantry', days: 5, low: 0 },
  { words: ['ผัก', 'คะน้า', 'กะหล่ำ', 'ผักกาด', 'ผักบุ้ง'], unit: 'ถุง', cat: 'fresh', place: 'fridge', days: 5, low: 0 },
  { words: ['ผลไม้', 'กล้วย', 'ส้ม', 'แอปเปิ้ล', 'มะม่วง'], unit: 'ลูก', cat: 'fresh', place: 'fridge', days: 7, low: 0 },
  { words: ['หมู', 'ไก่', 'เนื้อ', 'ปลา', 'กุ้ง'], unit: 'แพ็ก', cat: 'fresh', place: 'freezer', days: 90, low: 0 },
  { words: ['ไส้กรอก', 'แฮม', 'เบคอน'], unit: 'แพ็ก', cat: 'fresh', place: 'fridge', days: 14, low: 0 },
  { words: ['ชีส', 'เนย'], unit: 'ก้อน', cat: 'fresh', place: 'fridge', days: 30, low: 0 },
  { words: ['ข้าวสาร'], unit: 'ถุง', cat: 'food', place: 'pantry', low: 1 },
  { words: ['มาม่า', 'บะหมี่'], unit: 'ซอง', cat: 'food', place: 'pantry', days: 180, low: 3 },
  { words: ['น้ำปลา', 'ซีอิ๊ว', 'ซอส', 'น้ำมันหอย'], unit: 'ขวด', cat: 'seasoning', place: 'pantry', days: 365, low: 0 },
  { words: ['น้ำมัน'], unit: 'ขวด', cat: 'seasoning', place: 'pantry', days: 365, low: 0 },
  { words: ['น้ำตาล', 'เกลือ'], unit: 'ถุง', cat: 'seasoning', place: 'pantry', low: 0 },
  { words: ['ปลากระป๋อง', 'กระป๋อง'], unit: 'กระป๋อง', cat: 'food', place: 'pantry', days: 730, low: 1 },
  { words: ['น้ำดื่ม', 'น้ำเปล่า'], unit: 'แพ็ก', cat: 'drink', place: 'pantry', low: 1 },
  { words: ['กาแฟ', 'ชา'], unit: 'ถุง', cat: 'drink', place: 'pantry', days: 180, low: 0 },
  { words: ['ขนม'], unit: 'ถุง', cat: 'snack', place: 'pantry', days: 60, low: 0 },
  { words: ['ไอศกรีม', 'ไอติม'], unit: 'ถ้วย', cat: 'snack', place: 'freezer', days: 60, low: 0 },
  { words: ['ยาพารา', 'พาราเซตามอล', 'ยาแก้', 'ยาดม', 'ยาหม่อม', 'พลาสเตอร์', 'วิตามิน'], unit: 'ชิ้น', cat: 'medicine', place: 'other', low: 0 },
  { words: ['น้ำอัดลม', 'โค้ก', 'น้ำผลไม้', 'เบียร์'], unit: 'ขวด', cat: 'drink', place: 'fridge', days: 180, low: 0 },
  { words: ['ทิชชู่', 'กระดาษชำระ'], unit: 'ม้วน', cat: 'household', place: 'bath', low: 2 },
  { words: ['สบู่'], unit: 'ก้อน', cat: 'personal', place: 'bath', low: 1 },
  { words: ['แชมพู', 'ครีมนวด', 'ยาสีฟัน'], unit: 'ขวด', cat: 'personal', place: 'bath', low: 0 },
  { words: ['น้ำยาล้างจาน', 'ผงซักฟอก', 'น้ำยาซักผ้า', 'น้ำยาปรับผ้านุ่ม'], unit: 'ขวด', cat: 'household', place: 'other', low: 0 },
];

/** Defaults for a name, matched on the longest preset word it contains. */
export function presetFor(name: string): { unit: string; place: Place; cat: Cat; days?: number; low: number } | null {
  const n = name.trim();
  let best: Preset | null = null, len = 0;
  for (const p of PRESETS) for (const w of p.words) if (n.includes(w) && w.length > len) { best = p; len = w.length; }
  return best && { unit: best.unit, place: best.place, cat: best.cat, days: best.days, low: best.low };
}

/** "นมจืด 2 กล่อง" → { name: 'นมจืด', qty: 2, unit: 'กล่อง' }; numbers and units are optional. */
export function parseShopText(text: string): { name: string; qty: number; unit?: string } {
  const t = text.trim().replace(/\s+/g, ' ');
  const m = /^(.*?)\s*(?:x|×)?\s*(\d{1,4})\s*([^\d\s]{1,12})?$/.exec(t);
  if (m && m[1].trim()) return { name: m[1].trim().slice(0, NAME_MAX), qty: Math.min(MAX_QTY, Number(m[2])), unit: m[3] };
  return { name: t.slice(0, NAME_MAX), qty: 1 };
}

export type ExpiryState = 'expired' | 'soon' | 'ok' | 'none';
export const SOON_DAYS = 3;

export function expiryState(item: Pick<PantryItem, 'expiry' | 'qty'>, todayKey: string): ExpiryState {
  if (!item.expiry || item.qty <= 0) return 'none';
  if (item.expiry < todayKey) return 'expired';
  if (item.expiry <= addDaysKey(todayKey, SOON_DAYS)) return 'soon';
  return 'ok';
}

/** Whole days from today to the expiry (negative when past). */
export function daysLeft(expiry: string, todayKey: string): number {
  return Math.round((Date.parse(expiry + 'T00:00:00Z') - Date.parse(todayKey + 'T00:00:00Z')) / 86_400_000);
}

export function expiryText(expiry: string, todayKey: string): string {
  const d = daysLeft(expiry, todayKey);
  if (d < 0) return `หมดอายุแล้ว ${-d} วัน`;
  if (d === 0) return 'หมดอายุวันนี้';
  if (d === 1) return 'หมดอายุพรุ่งนี้';
  return `อีก ${d} วัน`;
}

export const isLow = (i: Pick<PantryItem, 'qty' | 'low'>) => i.low > 0 && i.qty <= i.low;

/** Same thing, ignoring spaces and case: "นม จืด" matches "นมจืด". */
export const sameName = (a: string, b: string) => a.replace(/\s+/g, '').toLowerCase() === b.replace(/\s+/g, '').toLowerCase();

/** Whether the open shopping list already has this item (so low stock doesn't add it twice). */
export const onList = (name: string, open: { text: string }[]) => open.some((s) => sameName(parseShopText(s.text).name, name));

/**
 * Restocking: qty adds up; the expiry shown is the earliest batch still in the house. If what was
 * there had run out, the new batch's expiry replaces it.
 */
export function restock(cur: Pick<PantryItem, 'qty' | 'expiry'>, addQty: number, newExpiry?: string): { qty: number; expiry?: string } {
  const qty = Math.min(MAX_QTY, cur.qty + addQty);
  if (cur.qty <= 0) return { qty, expiry: newExpiry };
  if (!cur.expiry) return { qty, expiry: newExpiry };
  if (!newExpiry) return { qty, expiry: cur.expiry };
  return { qty, expiry: cur.expiry < newExpiry ? cur.expiry : newExpiry };
}

/** Sort: expired, then soon, then low stock, then by name. */
export function sortPantry(items: PantryItem[], todayKey: string): PantryItem[] {
  const rank = (i: PantryItem) => { const s = expiryState(i, todayKey); return s === 'expired' ? 0 : s === 'soon' ? 1 : isLow(i) ? 2 : 3; };
  return [...items].sort((a, b) => rank(a) - rank(b) || (a.expiry ?? '9999').localeCompare(b.expiry ?? '9999') || a.name.localeCompare(b.name, 'th'));
}

/** Category for an item saved before categories existed: guess from its name. */
export const catOf = (name: string, saved?: string): Cat => (CATS.includes(saved as Cat) ? (saved as Cat) : presetFor(name)?.cat ?? 'other');
