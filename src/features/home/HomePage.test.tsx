import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { keyOf, today } from '../../lib/dates';
import { newProfile } from '../auth/profile';
import { computeModel, type Entries } from '../cycle/model';

const tk = keyOf(today());
const entries: Entries = { [tk]: { isPeriod: true, flow: 'Medium', isSex: false, note: '' } };
const model = computeModel(entries, today(), { cycleLength: 28, periodLength: 5 });
let profile = { ...newProfile({ displayName: 'Dart' }), cycleEnabled: true, cycleAsked: true };
let appts: unknown[] = [];

vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'A' }, profile }) }));
vi.mock('../couple/CoupleProvider', () => ({ useCouple: () => ({ couple: { id: 'c1', members: ['A', 'B'], photos: {}, since: null }, partnerId: 'B', partnerName: 'พีม' }) }));
vi.mock('../theme/ThemeProvider', () => ({ useTheme: () => ({ resolved: 'light', setMode: () => {} }) }));
vi.mock('../cycle/CycleProvider', () => ({ useCycle: () => ({ entries, model, settings: { cycleLength: 28, periodLength: 5, shareLevel: 'none' }, migrationBlocked: false, retryMigration: () => {} }) }));
vi.mock('../cycle/CycleShareSync', () => ({ usePartnerCycle: () => null }));
vi.mock('../cycle/cycleRepo', () => ({ cycleRepo: {} }));
vi.mock('../calendar/useOccurrences', () => ({ useOccurrences: () => [] }));
vi.mock('../appointments/apptRepo', () => ({ useAppointments: () => appts }));
vi.mock('../us/usRepo', () => ({ useComplaints: () => [], useThanks: () => [], useAgreements: () => [] }));
vi.mock('../../ui/Toast', () => ({ useToast: () => () => {} }));

const { HomePage } = await import('./HomePage');
const renderHome = () => render(<MemoryRouter><HomePage /></MemoryRouter>);

test('cycle owners get the period month calendar right on home', () => {
  renderHome();
  expect(screen.getByRole('grid', { name: 'ปฏิทินรอบเดือน' })).toBeTruthy();
  expect(screen.getByRole('button', { name: new RegExp(`^${tk}, ประจำเดือน`) })).toBeTruthy();
});

test('people not tracking their cycle do not get the calendar', () => {
  profile = { ...profile, cycleEnabled: false };
  renderHome();
  expect(screen.queryByRole('grid', { name: 'ปฏิทินรอบเดือน' })).toBeNull();
  profile = { ...profile, cycleEnabled: true };
});

test('"needs you" appears only when something waits on me', () => {
  renderHome();
  expect(screen.queryByRole('region', { name: 'รอคุณอยู่' })).toBeNull();
  appts = [{ id: 'x', createdBy: 'B', title: 'กินข้าว', date: tk, start: '19:00', end: '21:00', status: 'pending', updatedAt: 1 }];
  renderHome();
  expect(screen.getByRole('region', { name: 'รอคุณอยู่' })).toBeTruthy();
  expect(screen.getByText('นัดรอคุณตอบ 1 นัด')).toBeTruthy();
  appts = [];
});
