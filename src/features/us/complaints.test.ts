import { complaintState, deliverAtFor, markResolved, mergeComplaints, needsMyAction, type Complaint } from './complaints';

test('mine + delivered merge without duplicates, newest first', () => {
  const a = { id: 'a', author: 'A', text: '', level: 'mild' as const, deliverAt: 0, resolvedBy: [], createdAt: 1 };
  const b = { ...a, id: 'b', author: 'B', createdAt: 3 };
  const a2 = { ...a, ackAt: 5 };
  expect(mergeComplaints([a], [a2, b]).map((c) => c.id)).toEqual(['b', 'a']);
  expect(mergeComplaints([a], [a2, b]).find((c) => c.id === 'a')).toEqual(a);
});


const complaint = (p: Partial<Complaint> = {}): Complaint => ({ id: 'c1', author: 'A', text: 'ตอบแชทช้า', level: 'annoyed', deliverAt: 1000, resolvedBy: [], createdAt: 0, ...p });
const MEMBERS: [string, string] = ['A', 'B'];

test('scheduled until deliverAt, then awaiting ack, then open', () => {
  const c = complaint();
  expect(complaintState(c, 999, MEMBERS)).toBe('scheduled');
  expect(complaintState(c, 1000, MEMBERS)).toBe('awaiting_ack');
  expect(complaintState({ ...c, ackAt: 1001 }, 1002, MEMBERS)).toBe('open');
});

test('resolved only when both confirm', () => {
  const openC = complaint({ ackAt: 1001 });
  const one = markResolved(openC, 'A');
  expect(one.resolvedBy).toEqual(['A']);
  expect(complaintState(one, 2000, MEMBERS)).toBe('open');
  expect(complaintState(markResolved(one, 'B'), 2000, MEMBERS)).toBe('resolved');
  expect(markResolved(one, 'A').resolvedBy).toEqual(['A']);
});

test('deliverAt adds the delay', () => {
  expect(deliverAtFor(0, 2)).toBe(7_200_000);
  expect(deliverAtFor(1000, 6)).toBe(1000 + 21_600_000);
});

test('needsMyAction: partner must ack, then both may confirm', () => {
  const c = complaint();
  expect(needsMyAction(c, 'B', 1000, MEMBERS)).toBe(true);
  expect(needsMyAction(c, 'B', 999, MEMBERS)).toBe(false);
  expect(needsMyAction(c, 'A', 1000, MEMBERS)).toBe(false);
  expect(needsMyAction(markResolved(complaint({ ackAt: 1 }), 'B'), 'A', 2000, MEMBERS)).toBe(true);
});
