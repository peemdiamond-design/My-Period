/**
 * Parses text copied (Select All → Copy) from the TU registrar page "ตารางเรียน/สอบ".
 *
 * What the copied text contains:
 *  - The weekly grid as "day name" lines followed by "CODE (SECTION)" and a building/room line.
 *    Class *times* are only shown by box position on the page, so they are NOT in the text;
 *    the import screen asks for them.
 *  - The exam table: CODE, English name, Thai name, notes/instructors, SECTION, then midterm
 *    and final entries ("คณะไม่ระบุวันเวลาสอบ" or "(C) 14 พ.ค. 2570" + "เวลา 09:00-12:00").
 * Student id, name and advisor at the top of the page are ignored and never returned.
 */
export type RegClass = { day: number; room?: string };
export type RegExam = { kind: 'mid' | 'final'; date: string; start?: string; end?: string };
export type RegCourse = { code: string; name: string; nameTh?: string; section?: string; classes: RegClass[]; exams: RegExam[] };
export type RegParse = { semesterLabel?: string; courses: RegCourse[] };

const DAYS: Record<string, number> = { อาทิตย์: 0, จันทร์: 1, อังคาร: 2, พุธ: 3, พฤหัสบดี: 4, ศุกร์: 5, เสาร์: 6 };
const MONTHS: Record<string, number> = {
  'ม.ค.': 1, 'ก.พ.': 2, 'มี.ค.': 3, 'เม.ย.': 4, 'พ.ค.': 5, 'มิ.ย.': 6, 'ก.ค.': 7, 'ส.ค.': 8, 'ก.ย.': 9, 'ต.ค.': 10, 'พ.ย.': 11, 'ธ.ค.': 12,
};
const CODE = /^[A-Z]{2,4}\d{3}$/;
const GRID_CELL = /^([A-Z]{2,4}\d{3}) \((\d{6})\)$/;
const SECTION = /^\d{6}$/;
const EXAM_DATE = /^\([A-Z]\)\s*(\d{1,2})\s+(\S+)\s+(\d{4})$/;
const EXAM_TIME = /^เวลา\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/;
const NO_EXAM = 'คณะไม่ระบุวันเวลาสอบ';
const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (t: string) => { const [h, m] = t.split(':'); return `${pad(Number(h))}:${m}`; };

export function parseRegText(text: string): RegParse {
  const lines = (text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const semIdx = lines.findIndex((l) => l.startsWith('ภาคการศึกษาที่'));
  const semesterLabel = semIdx >= 0 ? (lines[semIdx].replace('ภาคการศึกษาที่', '').trim() || lines[semIdx + 1])?.match(/^\d\/\d{4}$/)?.[0] : undefined;

  // Weekly grid: between "วัน/เวลา" and the "หมายเหตุ:" note.
  const classes = new Map<string, RegClass[]>();
  const gStart = lines.indexOf('วัน/เวลา');
  const gEnd = lines.findIndex((l, i) => i > gStart && l.startsWith('หมายเหตุ'));
  if (gStart >= 0) {
    let day: number | null = null;
    for (let i = gStart + 1; i < (gEnd > 0 ? gEnd : lines.length); i++) {
      const l = lines[i];
      if (l in DAYS) { day = DAYS[l]; continue; }
      const m = l.match(GRID_CELL);
      if (!m || day === null) continue;
      const roomLine = lines[i + 1];
      const room = roomLine && roomLine !== 'N/A' && !(roomLine in DAYS) && !GRID_CELL.test(roomLine) ? roomLine : undefined;
      const list = classes.get(m[1]) ?? [];
      if (!list.some((c) => c.day === day)) list.push(room ? { day, room } : { day });
      classes.set(m[1], list);
    }
  }

  // Exam table: after the "สอบปลายภาค" header.
  const courses: RegCourse[] = [];
  const eStart = lines.indexOf('สอบปลายภาค');
  if (eStart >= 0) {
    let i = eStart + 1;
    while (i < lines.length) {
      if (!CODE.test(lines[i])) { i++; continue; }
      const code = lines[i];
      const name = lines[i + 1] ?? code;
      const nameTh = lines[i + 2] && !SECTION.test(lines[i + 2]) ? lines[i + 2] : undefined;
      let j = i + 1;
      while (j < lines.length && !SECTION.test(lines[j]) && !CODE.test(lines[j])) j++;
      const section = SECTION.test(lines[j] ?? '') ? lines[j] : undefined;
      const exams: RegExam[] = [];
      let k = section ? j + 1 : j;
      for (const kind of ['mid', 'final'] as const) {
        if (lines[k] === NO_EXAM) { k++; continue; }
        const d = lines[k]?.match(EXAM_DATE);
        if (!d) break;
        const month = MONTHS[d[2]];
        const t = lines[k + 1]?.match(EXAM_TIME);
        if (month) exams.push({ kind, date: `${Number(d[3]) - 543}-${pad(month)}-${pad(Number(d[1]))}`, ...(t ? { start: hhmm(t[1]), end: hhmm(t[2]) } : {}) });
        k += t ? 2 : 1;
        while (k < lines.length && (lines[k].startsWith('ห้อง') || lines[k].startsWith('ที่นั่ง'))) k++;
      }
      courses.push({ code, name, ...(nameTh ? { nameTh } : {}), ...(section ? { section } : {}), classes: classes.get(code) ?? [], exams });
      i = Math.max(k, i + 1);
    }
  }
  // Courses in the grid but missing from the exam table still count.
  for (const [code, cls] of classes) if (!courses.some((c) => c.code === code)) courses.push({ code, name: code, classes: cls, exams: [] });
  return { ...(semesterLabel ? { semesterLabel } : {}), courses };
}
