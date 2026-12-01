import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { parseConfig } from './model';

let isAdmin = false;
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'A' } }) }));
vi.mock('./useIsAdmin', () => ({ useIsAdmin: () => isAdmin }));
vi.mock('./configRepo', () => ({ configRepo: { fetch: async () => parseConfig(undefined) } }));
const { AppStatus } = await import('./AppStatus');

const load = (d: unknown) => async () => parseConfig(d);
beforeEach(() => { isAdmin = false; });

test('shows the banner above the app', async () => {
  render(<AppStatus load={load({ banner: { text: 'อัปเดตใหม่มาแล้ว' } })}><p>app</p></AppStatus>);
  expect(await screen.findByText('อัปเดตใหม่มาแล้ว')).toBeTruthy();
  expect(screen.getByText('app')).toBeTruthy();
});

test('maintenance blocks non-admins', async () => {
  render(<AppStatus load={load({ maintenance: { on: true, message: 'กลับมา 22:00' } })}><p>app</p></AppStatus>);
  expect(await screen.findByText('กลับมา 22:00')).toBeTruthy();
  expect(screen.queryByText('app')).toBeNull();
});

test('admins get through maintenance with a notice', async () => {
  isAdmin = true;
  render(<AppStatus load={load({ maintenance: { on: true } })}><p>app</p></AppStatus>);
  await waitFor(() => expect(screen.getByText(/โหมดปิดปรับปรุงเปิดอยู่/)).toBeTruthy());
  expect(screen.getByText('app')).toBeTruthy();
});

test('no config: just the app', async () => {
  render(<AppStatus load={load(undefined)}><p>app</p></AppStatus>);
  expect(await screen.findByText('app')).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();
});
