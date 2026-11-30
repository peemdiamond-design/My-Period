import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { newProfile, type Profile } from '../auth/profile';

let profile: Profile = newProfile({ displayName: 'Peem' });
const update = vi.fn(async () => {});
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'u1' }, profile }) }));
vi.mock('../auth/profileRepo', () => ({ profileRepo: { update: (...a: unknown[]) => update(...(a as [])) } }));
const updateSettings = vi.fn(async () => {});
vi.mock('./cycleRepo', () => ({ cycleRepo: { updateSettings: (...a: unknown[]) => updateSettings(...(a as [])) } }));

HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

const { CycleOnboarding } = await import('./CycleOnboarding');

beforeEach(() => { update.mockClear(); updateSettings.mockClear(); profile = newProfile({ displayName: 'Peem' }); });

test('new user is asked once; tracking privately shares nothing', () => {
  render(<CycleOnboarding />);
  expect(screen.getByRole('dialog')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'ติดตามแบบส่วนตัว' }));
  expect(update).toHaveBeenCalledWith('u1', { cycleEnabled: true, cycleAsked: true });
  expect(updateSettings).toHaveBeenCalledWith('u1', { shareLevel: 'none' });
});

test('tracking and sharing the phase is an explicit choice', () => {
  render(<CycleOnboarding />);
  fireEvent.click(screen.getByRole('button', { name: 'ติดตาม และให้แฟนเห็นช่วงของรอบ' }));
  expect(updateSettings).toHaveBeenCalledWith('u1', { shareLevel: 'phase' });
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
