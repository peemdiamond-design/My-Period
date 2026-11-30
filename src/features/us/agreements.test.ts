import { acceptAgreement, confirmCancel, editAgreement, requestCancel, type Agreement } from './agreements';

const proposedByA: Agreement = { id: 'g1', text: 'ทะเลาะแล้วห้ามข้ามคืน', proposedBy: 'A', acceptedBy: ['A'], version: 1, status: 'proposed' };
const activeAB: Agreement = { ...proposedByA, acceptedBy: ['A', 'B'], status: 'active' };

test('agreement becomes active when the other member accepts', () => {
  expect(acceptAgreement(proposedByA, 'B')).toMatchObject({ status: 'active', acceptedBy: ['A', 'B'] });
  expect(acceptAgreement(proposedByA, 'A')).toMatchObject({ status: 'proposed', acceptedBy: ['A'] });
});

test('editing an active agreement needs both again', () => {
  const e = editAgreement(activeAB, 'B', 'ทะเลาะแล้วคุยกันภายในคืนนั้น');
  expect(e).toMatchObject({ status: 'proposed', acceptedBy: ['B'], version: 2, text: 'ทะเลาะแล้วคุยกันภายในคืนนั้น', proposedBy: 'B' });
});

test('cancel needs the other member to confirm', () => {
  const r = requestCancel(activeAB, 'A');
  expect(r).toMatchObject({ status: 'cancel_requested', cancelRequestedBy: 'A' });
  expect(() => confirmCancel(r, 'A')).toThrow('not_allowed');
  expect(confirmCancel(r, 'B').status).toBe('cancelled');
});

test('only active agreements can be cancelled', () => {
  expect(() => requestCancel(proposedByA, 'A')).toThrow('not_allowed');
});
