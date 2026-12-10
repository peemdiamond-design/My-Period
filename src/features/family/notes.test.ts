import { pantryMorningNotes, familyExamNotes, choreAssignedNotes, choreMorningNotes, dateNotes, eventNotes, eventReminderNotes, familyThanksNote, presenceNotes, ruleNotes, suggestionNotes, type FamInfo } from './notes';

const f: FamInfo = { id: 'f1', name: 'บ้านเรา', members: ['P', 'M', 'K'], names: { P: 'พ่อ', M: 'แม่', K: 'น้อง' }, status: 'active' };
const ev = { id: 'e1', title: 'กินข้าว', date: '2026-12-12', start: '18:00', by: 'M', rsvp: { M: 'yes', K: 'no' } as Record<string, string>, createdAt: 150 };

test('new family event goes to everyone else, tagged with the family name', () => {
  const n = eventNotes(ev, f, 100, 200);
  expect(n.map((x) => x.to)).toEqual(['P', 'K']);
  expect(n[0].title).toBe('[บ้านเรา] แม่ชวนทั้งบ้าน');
  expect(n[0].kind).toBe('fEvents');
  expect(eventNotes({ ...ev, createdAt: 50, rsvpAt: 160 }, f, 100, 200).map((x) => x.to)).toEqual(['M']);
  expect(eventNotes({ ...ev, createdAt: 50 }, f, 100, 200)).toEqual([]);
});

test('event reminder skips people who said no', () => {
  expect(eventReminderNotes(ev, f, '2026-12-12').map((x) => x.to)).toEqual(['P', 'M']);
  expect(eventReminderNotes(ev, f, '2026-12-13')).toEqual([]);
});

test('morning chores: one note per person with today’s undone chores', () => {
  const chores: Parameters<typeof choreMorningNotes>[0] = [
    { id: 'a', title: 'ล้างจาน', assignees: ['K', 'M'], rotate: "daily", startKey: '2026-12-10', doneLog: {}, by: 'P' },
    { id: 'b', title: 'ทิ้งขยะ', assignees: ['K'], rotate: "none", startKey: "2026-12-01", doneLog: {}, by: 'P' },
    { id: 'c', title: 'รดน้ำ', assignees: ['K'], rotate: "none", startKey: "2026-12-01", doneLog: { '2026-12-10': 'K' }, by: 'P' },
  ];
  const n = choreMorningNotes(chores, f, '2026-12-10');
  expect(n).toHaveLength(1);
  expect(n[0]).toMatchObject({ to: 'K', title: '[บ้านเรา] วันนี้มีงานบ้าน 2 อย่าง', detail: 'ล้างจาน, ทิ้งขยะ' });
});

test('assigned chore notifies the assignee, not the one who set it', () => {
  const c = { id: 'a', title: 'ล้างจาน', assignees: ['P', 'K'], rotate: 'none' as const, startKey: '2026-12-10', doneLog: {}, by: 'P', updatedAt: 150 };
  expect(choreAssignedNotes(c, f, 100, 200, '2026-12-10').map((x) => x.to)).toEqual(['K']);
});

test('presence, dates, rules, suggestions and thanks', () => {
  const p = presenceNotes({ ...f, presence: { K: { s: 'home', at: 150 }, M: { s: 'out', at: 10 } } }, 100, 200);
  expect(p.map((x) => x.to)).toEqual(['P', 'M']);
  expect(p[0].title).toBe('[บ้านเรา] น้องถึงบ้านแล้ว 🏠');
  const d = { id: 'd', title: 'วันเกิดแม่', monthDay: '12-13', kind: 'birthday' as const, by: 'P' };
  expect(dateNotes(d, f, '2026-12-10')).toHaveLength(3);
  expect(dateNotes(d, f, '2026-12-11')).toEqual([]);
  expect(ruleNotes({ id: 'r', text: 'x', by: 'P', votes: ['P'], status: 'proposed', updatedAt: 150 }, f, 100, 200).map((x) => x.to)).toEqual(['M', 'K']);
  expect(ruleNotes({ id: 'r', text: 'x', by: 'P', votes: ['P', 'M'], status: 'active', updatedAt: 150 }, f, 100, 200)).toHaveLength(3);
  const anon = suggestionNotes({}, f);
  expect(anon).toHaveLength(3);
  expect(anon[0].title).not.toMatch(/พ่อ|แม่|น้อง/);
  expect(suggestionNotes({ author: 'K' }, f).map((x) => x.to)).toEqual(['P', 'M']);
  expect(familyThanksNote({ from: 'K', to: 'M', text: 'ขอบคุณ' }, f)?.to).toBe('M');
  expect(familyThanksNote({ from: 'K', to: 'X', text: 'x' }, f)).toBeNull();
});

test('exam the evening before goes to admins only, and only if the student shares exams with this family', () => {
  const fam = { ...f, roles: { P: 'admin', M: 'admin', K: 'child' }, examShare: { K: true } };
  const exam = { owner: 'K', title: 'สอบคณิต', private: false, examId: 'x1', date: '2026-12-11' };
  const n = familyExamNotes(exam, fam, '2026-12-11');
  expect(n.map((x) => x.to)).toEqual(['P', 'M']);
  expect(n[0]).toMatchObject({ title: '[บ้านเรา] พรุ่งนี้น้องมีสอบ', detail: 'สอบคณิต' });
  expect(familyExamNotes(exam, { ...fam, examShare: {} }, '2026-12-11')).toEqual([]);
  expect(familyExamNotes({ ...exam, private: true }, fam, '2026-12-11')[0].detail).toBeUndefined();
  expect(familyExamNotes({ ...exam, examId: undefined }, fam, '2026-12-11')).toEqual([]);
});

test('pantry: morning note to adults for things expiring today/tomorrow (not kids, not used up)', () => {
  const fam = { ...f, roles: { P: 'admin', M: 'member', K: 'child' } };
  const items = [
    { name: 'นมจืด', qty: 1, expiry: '2026-12-11' }, { name: 'ขนมปัง', qty: 1, expiry: '2026-12-12' },
    { name: 'ไข่', qty: 6, expiry: '2026-12-20' }, { name: 'โยเกิร์ต', qty: 0, expiry: '2026-12-11' }, { name: 'ข้าวสาร', qty: 1 },
  ];
  const n = pantryMorningNotes(items, fam, '2026-12-11');
  expect(n.map((x) => x.to)).toEqual(['P', 'M']);
  expect(n[0]).toMatchObject({ kind: 'fPantry', title: '[บ้านเรา] ของใกล้หมดอายุ 2 อย่าง', detail: 'นมจืด (วันนี้), ขนมปัง (พรุ่งนี้)' });
  expect(pantryMorningNotes(items, fam, '2026-12-01')).toEqual([]);
  expect(pantryMorningNotes(items, { ...fam, status: 'ended' }, '2026-12-11')).toEqual([]);
});
