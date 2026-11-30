import { toIcs } from './ics';
import type { Appt } from './status';

const a: Appt = { id: 'a1', createdBy: 'A', title: 'ดินเนอร์ครบรอบ', date: '2026-12-05', start: '19:00', end: '21:30', place: 'ร้านริมน้ำ', status: 'accepted', updatedAt: 0 };

test('ics has a VEVENT with local start/end', () => {
  const ics = toIcs(a);
  expect(ics).toContain('BEGIN:VCALENDAR');
  expect(ics).toContain('BEGIN:VEVENT');
  expect(ics).toContain('UID:a1@fanflow.peemcn25.dev');
  expect(ics).toContain('DTSTART:20261205T190000');
  expect(ics).toContain('DTEND:20261205T213000');
  expect(ics).toContain('SUMMARY:ดินเนอร์ครบรอบ');
  expect(ics).toContain('LOCATION:ร้านริมน้ำ');
  expect(ics.split('\r\n').length).toBeGreaterThan(5);
});

test('ics escapes commas, semicolons and newlines', () => {
  expect(toIcs({ ...a, title: 'กิน, ดื่ม; เที่ยว', place: undefined, note: 'บรรทัด1\nบรรทัด2' })).toContain('SUMMARY:กิน\\, ดื่ม\\; เที่ยว');
  expect(toIcs({ ...a, note: 'บรรทัด1\nบรรทัด2' })).toContain('DESCRIPTION:บรรทัด1\\nบรรทัด2');
});
