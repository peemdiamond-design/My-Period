import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { newProfile } from '../auth/profile';
import { DEFAULT_PREFS } from './events';

let support = 'ok';
let on = false;
const enablePush = vi.fn(async () => { on = true; return 'on'; });
const update = vi.fn(async () => {});
vi.mock('./push', () => ({ pushSupport: async () => support, enablePush: (...a: unknown[]) => enablePush(...(a as [])), disablePush: async () => { on = false; }, thisDeviceOn: () => on }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'u1' }, profile: newProfile({}) }) }));
vi.mock('../auth/profileRepo', () => ({ profileRepo: { update: (...a: unknown[]) => update(...(a as [])) } }));
vi.mock('../../ui/Toast', () => ({ useToast: () => () => {} }));

const { NotifySettings } = await import('./NotifySettings');
const flush = () => act(async () => { await Promise.resolve(); });

beforeEach(() => { support = 'ok'; on = false; enablePush.mockClear(); update.mockClear(); });

test('iPhone users are told to add the app to the home screen first', async () => {
  support = 'ios-needs-install';
  render(<NotifySettings />);
  await flush();
  expect(screen.getByText(/เพิ่มไปยังหน้าจอโฮม/)).toBeTruthy();
  expect(screen.queryByRole('switch', { name: 'แจ้งเตือนบนเครื่องนี้' })).toBeNull();
});

test('turning on asks permission for this device; categories save to the profile', async () => {
  render(<NotifySettings />);
  await flush();
  fireEvent.click(screen.getByRole('switch', { name: 'แจ้งเตือนบนเครื่องนี้' }));
  await flush();
  expect(enablePush).toHaveBeenCalledWith('u1');
  fireEvent.click(screen.getByRole('switch', { name: 'เตือนเรื่องนัด' }));
  expect(update).toHaveBeenCalledWith('u1', { notify: { ...DEFAULT_PREFS, appts: false } });
  // The cycle reminder is only offered to people tracking their cycle.
  expect(screen.queryByRole('switch', { name: 'เตือนรอบเดือน' })).toBeNull();
});

test('lock-screen details are off by default and explained', async () => {
  on = true;
  render(<NotifySettings />);
  await flush();
  expect(screen.getByRole('switch', { name: 'แสดงรายละเอียดบนหน้าจอล็อก' }).getAttribute('aria-checked')).toBe('false');
});

test('hidden entirely until push is configured', async () => {
  support = 'not-configured';
  const { container } = render(<NotifySettings />);
  await flush();
  expect(container.textContent).toBe('');
});
