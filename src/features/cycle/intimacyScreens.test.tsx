import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { keyOf, today } from '../../lib/dates';
import { computeModel, type Entries } from './model';

const t = today();
const day = (n: number) => keyOf(new Date(t.getFullYear(), t.getMonth(), n));
// A cell's label gains ", วันนี้" when it is today (the 1st or 2nd of the month).
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cell = (label: string) => new RegExp(`^${esc(label)}(, วันนี้)?$`);
const entries: Entries = {
  [day(1)]: { isPeriod: true, flow: 'Medium', isSex: true, sexProtection: 'protected', note: '' },
  [day(2)]: { isPeriod: false, isSex: false, note: 'x' },
};
const model = computeModel(entries, t, { cycleLength: 28, periodLength: 5 });

vi.mock('./CycleProvider', () => ({ useCycle: () => ({ entries, model, settings: { cycleLength: 28, periodLength: 5 }, migrationBlocked: false, retryMigration: () => {} }) }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));
vi.mock('../../ui/Toast', () => ({ useToast: () => () => {} }));
vi.mock('./cycleRepo', () => ({ cycleRepo: {} }));

const { CyclePage } = await import('./CyclePage');
const { StatsPage } = await import('./StatsPage');

test('calendar marks intimacy days and the filter dims the others', () => {
  render(<MemoryRouter><CyclePage /></MemoryRouter>);
  const marked = screen.getByRole('button', { name: cell(`${day(1)}, ประจำเดือน, มีเพศสัมพันธ์ (ป้องกัน)`) });
  expect(within(marked).getByText('🤎')).toBeTruthy();
  const plain = screen.getByRole('button', { name: cell(day(2)) });
  expect(plain.className).not.toContain('opacity-30');
  fireEvent.click(screen.getByRole('button', { name: '🤎 เฉพาะวันที่มี' }));
  expect(screen.getByRole('button', { name: cell(day(2)) }).className).toContain('opacity-30');
});

test('stats page shows the intimacy KPIs, protection split and love log', () => {
  render(<MemoryRouter><StatsPage /></MemoryRouter>);
  expect(screen.getByText('เดือนนี้')).toBeTruthy();
  expect(screen.getByText('ครั้งล่าสุด')).toBeTruthy();
  expect(screen.getByRole('img', { name: 'ป้องกัน 1 ไม่ป้องกัน 0 ไม่ระบุ 0' })).toBeTruthy();
  expect(screen.getByText('บันทึกความรัก')).toBeTruthy();
  expect(screen.getAllByText('ป้องกัน').length).toBeGreaterThan(0);
});
