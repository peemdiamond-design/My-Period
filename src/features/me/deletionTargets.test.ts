import { deletionTargets } from './deletionTargets';

test('covers my data in every couple (ended ones too) and the profile doc last', () => {
  const paths = deletionTargets('A', [
    { id: 'c1', myBusyIds: ['b1', 'b2'] },
    { id: 'old', myBusyIds: ['b9'] },
  ]);
  expect(paths).toEqual([
    'couples/c1/busy/b1', 'couples/c1/busy/b2', 'couples/c1/cycleShare/A',
    'couples/old/busy/b9', 'couples/old/cycleShare/A',
    'users/A/private/cycle', 'users/A/private/busyTitles', 'users/A/private/push', 'users/A/meta/profile',
    'users/A',
  ]);
});

test('works with no couples', () => {
  expect(deletionTargets('A', [])).toEqual(['users/A/private/cycle', 'users/A/private/busyTitles', 'users/A/private/push', 'users/A/meta/profile', 'users/A']);
});

test('an unused invite (with my name and photo) is deleted too', () => {
  expect(deletionTargets('A', [], 'ABC234')[0]).toBe('invites/ABC234');
});
