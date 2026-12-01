import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'ADM' } }) }));
vi.mock('../../ui/Toast', () => ({ useToast: () => () => {} }));
vi.mock('./adminRepo', () => ({
  adminRepo: { watchStats: (cb: (s: null) => void) => { cb(null); return () => {}; }, days: async () => [], watchRequests: (cb: (r: []) => void) => { cb([]); return () => {}; }, queue: vi.fn() },
  SUPPORT_WORKFLOW_URL: 'x', STATS_WORKFLOW_URL: 'y',
}));
const { default: AdminPage } = await import('./AdminPage');
const { SupportTab } = await import('./SupportTab');

test('non-admins see no admin content', () => {
  render(<MemoryRouter><AdminPage isAdmin={() => false} /></MemoryRouter>);
  expect(screen.getByText('ไม่มีสิทธิ์')).toBeTruthy();
  expect(screen.queryByText('ภาพรวม')).toBeNull();
});

test('admins land on the overview', () => {
  render(<MemoryRouter><AdminPage isAdmin={() => true} /></MemoryRouter>);
  expect(screen.getByText(/ยังไม่มีสถิติ/)).toBeTruthy();
});

test('support: delete needs the email typed twice before it can be queued', async () => {
  const queue = vi.fn(async () => ({}) as never);
  render(<SupportTab uid="ADM" queue={queue} />);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'deleteUser' } });
  const [email, again] = screen.getAllByRole('textbox');
  fireEvent.change(email, { target: { value: 'a@b.co' } });
  const btn = screen.getByRole('button', { name: 'เข้าคิว' }) as HTMLButtonElement;
  expect(btn.disabled).toBe(true);
  fireEvent.change(again, { target: { value: 'a@b.co' } });
  expect(btn.disabled).toBe(false);
  fireEvent.click(btn);
  await vi.waitFor(() => expect(queue).toHaveBeenCalledWith('ADM', 'deleteUser', 'a@b.co', 'a@b.co'));
});
