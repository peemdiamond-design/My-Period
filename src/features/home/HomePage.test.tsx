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
let since: string | null = null;
vi.mock('../couple/CoupleProvider', () => ({ useCouple: () => ({ couple: { id: 'c1', members: ['A', 'B'], photos: {}, since }, partnerId: 'B', partnerName: 'พีม' }) }));
vi.mock('../theme/ThemeProvider', () => ({ useTheme: () => ({ resolved: 'light', setMode: () => {} }) }));
vi.mock('../cycle/CycleProvider', () => ({ useCycle: () => ({ entries, model, settings: { cycleLength: 28, periodLength: 5, shareLevel: 'none' }, migrationBlocked: false, retryMigration: () => {} }) }));
vi.mock('../cycle/CycleShareSync', () => ({ usePartnerCycle: () => null }));
vi.mock('../cycle/cycleRepo', () => ({ cycleRepo: {} }));
vi.mock('../calendar/useOccurrences', () => ({ useOccurrences: () => [] }));
vi.mock('../appointments/apptRepo', () => ({ useAppointments: () => appts }));
vi.mock('../us/usRepo', () => ({ useComplaints: () => [], useThanks: () => [], useAgreements: () => [] }));
vi.mock('../family/FamilyProvider', () => ({ useFamilies: () => ({ families: [], loading: false, byId: () => null }), readMode: () => 'couple', saveMode: () => {} }));
vi.mock('../family/familyRepo', () => ({ familyRepo: {} }));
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

test('days together is the first, biggest thing on home', () => {
  since = '2025-02-14';
  const { container } = renderHome();
  const hero = screen.getByRole('region', { name: 'คบกันมา' });
  expect(hero).toBeTruthy();
  expect(container.querySelector('section')).toBe(hero);   // first section on the page
  expect(hero.textContent).toMatch(/วัน/);
  since = null;
});

test('without a start date, home invites you to set it', () => {
  renderHome();
  expect(screen.getByRole('link', { name: /ตั้งวันเริ่มคบ/ })).toBeTruthy();
});
