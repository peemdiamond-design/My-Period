import { pendingForMe, transition, waitingOn, type Appt } from './status';

const p: Appt = { id: 'a1', createdBy: 'A', title: 'ดินเนอร์ครบรอบ', date: '2026-12-05', start: '19:00', end: '21:00', status: 'pending', updatedAt: 0 };

test('invitee accepts or declines a pending invite; creator cannot accept', () => {
  expect(transition(p, 'B', 'accept').status).toBe('accepted');
  expect(transition(p, 'B', 'decline').status).toBe('declined');
  expect(() => transition(p, 'A', 'accept')).toThrow('not_allowed');
});

test('counter swaps who must answer', () => {
  const c = transition(p, 'B', 'counter', { date: '2026-12-07', start: '13:00', end: '15:00', by: 'B' });
  expect(c.status).toBe('countered');
  expect(waitingOn(c)).toBe('A');
  const ok = transition(c, 'A', 'accept');
  expect(ok.status).toBe('accepted');
  expect(ok).toMatchObject({ date: '2026-12-07', start: '13:00', end: '15:00' });
  expect(ok.counter).toBeUndefined();
  expect(() => transition(c, 'B', 'accept')).toThrow('not_allowed');
});

test('declining a counter-proposal declines the appointment', () => {
  const c = transition(p, 'B', 'counter', { date: '2026-12-07', start: '13:00', end: '15:00', by: 'B' });
  expect(transition(c, 'A', 'decline').status).toBe('declined');
});

test('either side can cancel an accepted appointment; finished ones are final', () => {
  const a = transition(p, 'B', 'accept');
  expect(transition(a, 'A', 'cancel').status).toBe('cancelled');
  expect(transition(a, 'B', 'cancel').status).toBe('cancelled');
  expect(() => transition({ ...a, status: 'declined' }, 'B', 'accept')).toThrow('not_allowed');
});

test('pendingForMe counts invites waiting on me', () => {
  const c = transition(p, 'B', 'counter', { date: '2026-12-07', start: '13:00', end: '15:00', by: 'B' });
  expect(pendingForMe([p, c, { ...p, id: 'a3', status: 'accepted' }], 'B')).toBe(1);
  expect(pendingForMe([p, c], 'A')).toBe(1);
});
