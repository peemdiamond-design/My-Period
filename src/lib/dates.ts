const pad = (n: number) => String(n).padStart(2, '0');

export const keyOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseKey = (k: string): Date => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (d: Date, n: number): Date => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
};

export const diffDays = (a: Date, b: Date): number =>
  Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);

export const isDateKey = (k: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(k);

export const today = (): Date => {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
};

export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMinutes = (m: number): string => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

/** 0 = Sunday … 6 = Saturday */
export const weekdayOf = (key: string): number => parseKey(key).getDay();

/** Monday of the week containing `key`. */
export const startOfWeekKey = (key: string): string => {
  const wd = weekdayOf(key);
  return keyOf(addDays(parseKey(key), wd === 0 ? -6 : 1 - wd));
};

export const addDaysKey = (key: string, n: number): string => keyOf(addDays(parseKey(key), n));

export const THAI_WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
export const THAI_WEEKDAYS_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
export const THAI_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
export const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

/** e.g. "ส. 30 พ.ย." */
export const shortThai = (key: string): string => {
  const d = parseKey(key);
  return `${THAI_WEEKDAYS_SHORT[d.getDay()]}. ${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]}`;
};
