import { agreementNote, apptNote, complaintNote, cycleNote, moodNotes, render, splitTokens, thanksNote, type CoupleInfo, type Prefs } from './events';
import { computeModel, type Entries } from '../cycle/model';

const couple: CoupleInfo = { id: 'c1', members: ['A', 'B'], names: { A: 'พีม', B: 'ดาร์ท' }, status: 'active' };
const appt = { id: 'x', createdBy: 'A', title: 'กินข้าวร้านโปรด', date: '2026-12-05', start: '19:00', end: '21:00', status: 'pending' as const, updatedAt: 5, updatedBy: 'A' };

test('a new appointment goes to the other person, never to the one who made it', () => {
  const n = apptNote(appt, couple)!;
  expect(n.to).toBe('B');
  expect(n.title).toBe('พีมชวนนัด');
  expect(n.kind).toBe('appts');
  expect(n.url).toBe('/appointments');
  expect(apptNote({ ...appt, status: 'accepted', updatedBy: 'B' }, couple)!).toMatchObject({ to: 'A', title: 'ดาร์ทตอบรับนัดแล้ว' });
  expect(apptNote({ ...appt, status: 'countered', updatedBy: 'B' }, couple)!.title).toBe('ดาร์ทเสนอเวลาใหม่');
});

test('appointment details only appear when the recipient opted in', () => {
  const n = apptNote(appt, couple)!;
  const off: Prefs = { appts: true, us: true, cycle: false, mood: true, details: false };
  expect(render(n, off).body).toBe('เปิดแอปเพื่อดูรายละเอียด');
  expect(render(n, { ...off, details: true }).body).toBe('กินข้าวร้านโปรด · ส. 5 ธ.ค. 19:00');
});

test('no notification for ended couples or unknown actors', () => {
  expect(apptNote(appt, { ...couple, status: 'ended' })).toBeNull();
  expect(apptNote({ ...appt, updatedBy: undefined }, couple)).toBeNull();
});

test('complaints never reveal their text, even with details on', () => {
  const n = complaintNote({ author: 'A', text: 'ลืมวันเกิด' }, couple)!;
  expect(n.to).toBe('B');
  const r = render(n, { appts: true, us: true, cycle: false, mood: true, details: true });
  expect(`${r.title} ${r.body}`).not.toContain('ลืมวันเกิด');
});

test('agreements: proposals go to the other member, cancel requests too', () => {
  expect(agreementNote({ text: 'ห้ามข้ามคืน', proposedBy: 'A', acceptedBy: ['A'], status: 'proposed' }, couple)!).toMatchObject({ to: 'B', title: 'พีมเสนอข้อตกลง' });
  expect(agreementNote({ text: 't', proposedBy: 'A', acceptedBy: ['A', 'B'], status: 'cancel_requested', cancelRequestedBy: 'B' }, couple)!).toMatchObject({ to: 'A', title: 'ดาร์ทขอยกเลิกข้อตกลง' });
  expect(agreementNote({ text: 't', proposedBy: 'A', acceptedBy: ['A', 'B'], status: 'active' }, couple)).toBeNull();
});

test('thanks goes to the partner', () => {
  expect(thanksNote({ author: 'B', text: 'ขอบคุณนะ' }, couple)!).toMatchObject({ to: 'A', title: 'ดาร์ทขอบคุณคุณ' });
});

test('cycle reminder is discreet and fires 2 days before and on the day', () => {
  const t = new Date(2026, 10, 30);
  const entries: Entries = {};
  for (let d = 4; d <= 8; d++) entries[`2026-11-0${d}`] = { isPeriod: true, isSex: false, note: '' }; // next ≈ 2 Dec
  const model = computeModel(entries, t, { cycleLength: 28, periodLength: 5 });
  const n = cycleNote('A', model)!;
  expect(n).toMatchObject({ to: 'A', kind: 'cycle', url: '/cycle' });
  const r = render(n, { appts: true, us: true, cycle: true, mood: true, details: true });
  expect(`${r.title} ${r.body}`).not.toMatch(/ประจำเดือน|รอบเดือน|period/i);
  expect(cycleNote('A', computeModel(entries, new Date(2026, 10, 25), { cycleLength: 28, periodLength: 5 }))).toBeNull();
});

import { examNote } from './events';

test('exam reminder goes to the owner the day before, without the course name if private', () => {
  const item = { owner: 'A', title: 'สอบ CN201', private: false, examId: 'e1', date: '2027-03-03' };
  const n = examNote(item, '2027-03-03')!;
  expect(n).toMatchObject({ to: 'A', kind: 'appts', title: 'พรุ่งนี้มีสอบ', url: '/calendar' });
  expect(render(n, { appts: true, us: true, cycle: false, mood: true, details: true }).body).toBe('สอบ CN201');
  const priv = examNote({ ...item, private: true, title: '' }, '2027-03-03')!;
  expect(render(priv, { appts: true, us: true, cycle: false, mood: true, details: true }).body).toBe('เปิดแอปเพื่อดูรายละเอียด');
  expect(examNote({ ...item, examId: undefined }, '2027-03-03')).toBeNull();
  expect(examNote(item, '2027-03-04')).toBeNull();
});

test('mood change notifies the partner only, once per run window', () => {
  const c = { id: 'c1', members: ['A', 'B'], names: { A: 'พีม', B: 'มิว' }, status: 'active',
    moods: { A: { m: 'love', e: '😍', note: 'คิดถึงนะ', at: 150 }, B: { m: 'sleepy', e: '😴', note: '', at: 50 } } };
  const notes = moodNotes(c, 100, 200);
  expect(notes).toEqual([{ to: 'B', kind: 'mood', url: '/', tag: 'mood-A', title: 'พีมรู้สึกรักนะ 😍', detail: 'คิดถึงนะ' }]);
  expect(moodNotes(c, 150, 200)).toEqual([]);
  expect(moodNotes({ ...c, status: 'ended' }, 100, 200)).toEqual([]);
  expect(render(notes[0], { appts: true, us: true, cycle: false, mood: true, details: false }).body).toBe('เปิดแอปเพื่อดูรายละเอียด');
});

test('tokens not refreshed in 60 days are stale; fresh ones are kept', () => {
  const now = Date.UTC(2026, 11, 4);
  const day = 24 * 3600_000;
  const r = splitTokens({ fresh: { at: now - day }, edge: { at: now - 60 * day }, old: { at: now - 61 * day }, noAt: {} }, now);
  expect(r.live.sort()).toEqual(['edge', 'fresh']);
  expect(r.stale.sort()).toEqual(['noAt', 'old']);
});
