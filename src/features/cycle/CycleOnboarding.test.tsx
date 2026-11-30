import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { newProfile, type Profile } from '../auth/profile';

let profile: Profile = newProfile({ displayName: 'Peem' });
const update = vi.fn(async () => {});
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'u1' }, profile }) }));
vi.mock('../auth/profileRepo', () => ({ profileRepo: { update: (...a: unknown[]) => update(...(a as [])) } }));

HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

const { CycleOnboarding } = await import('./CycleOnboarding');

beforeEach(() => { update.mockClear(); profile = newProfile({ displayName: 'Peem' }); });

test('new user is asked once; choosing to track turns it on', () => {
  render(<CycleOnboarding />);
  expect(screen.getByRole('dialog')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'ติดตามรอบเดือน' }));
  expect(update).toHaveBeenCalledWith('u1', { cycleEnabled: true, cycleAsked: true });
});

test('choosing not to use it only records that we asked', () => {
  render(<CycleOnboarding />);
  fireEvent.click(screen.getByRole('button', { name: 'ไม่ใช้' }));
  expect(update).toHaveBeenCalledWith('u1', { cycleAsked: true });
});

test('people already tracking, or already asked, see nothing', () => {
  profile = { ...newProfile({}), cycleEnabled: true };
  const { container, rerender } = render(<CycleOnboarding />);
  expect(container.querySelector('dialog[open]')).toBeNull();
  profile = { ...newProfile({}), cycleAsked: true };
  rerender(<CycleOnboarding />);
  expect(container.querySelector('dialog[open]')).toBeNull();
});
