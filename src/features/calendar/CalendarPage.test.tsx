import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { addDaysKey, keyOf, today } from '../../lib/dates';
import type { BusyItem, Occurrence } from './recurrence';

const tk = keyOf(today());
const other = addDaysKey(tk, tk.endsWith('-01') ? 1 : -1); // another day in this month
const items: BusyItem[] = [
  { id: 'm1', owner: 'A', title: 'เรียนคณิต', private: false, date: tk, allDay: false, start: '09:00', end: '12:00', repeat: { freq: 'weekly', days: [today().getDay()] }, exceptions: [] },
  { id: 'p1', owner: 'B', title: 'ทำงาน', private: false, date: other, allDay: false, start: '13:00', end: '17:00', repeat: { freq: 'none' }, exceptions: [] },
];
const occ: Occurrence[] = [
  { itemId: 'm1', owner: 'A', date: tk, startMin: 540, endMin: 720, title: 'เรียนคณิต', private: false },
  { itemId: 'p1', owner: 'B', date: other, startMin: 780, endMin: 1020, title: 'ทำงาน', private: false },
];

vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'A' }, profile: { nickname: 'พีม', wakeWindow: { start: '08:00', end: '23:00' } } }) }));
vi.mock('../couple/CoupleProvider', () => ({ useCouple: () => ({ couple: { id: 'c1' }, partnerId: 'B', partnerName: 'ดาร์ท' }) }));
vi.mock('./busyRepo', () => ({ useBusy: () => items }));
vi.mock('./useOccurrences', () => ({ useOccurrences: () => occ }));
vi.mock('./BusyForm', () => ({ BusyForm: () => null }));

// jsdom has no <dialog> modal support.
HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

const { CalendarPage } = await import('./CalendarPage');
const renderPage = () => render(<MemoryRouter><CalendarPage /></MemoryRouter>);

test('month grid marks today clearly and opens today by default', () => {
  renderPage();
  const cell = screen.getByRole('button', { name: new RegExp(`^${tk}.*วันนี้`) });
  expect(cell.getAttribute('aria-current')).toBe('date');
  expect(cell.getAttribute('aria-pressed')).toBe('true');
  const panel = screen.getByRole('region', { name: 'ตารางวันที่เลือก' });
  expect(within(panel).getByText('วันนี้')).toBeTruthy();
  expect(within(panel).getByText('เรียนคณิต')).toBeTruthy();
  expect(within(panel).getByText('09:00–12:00')).toBeTruthy();
});

test('tapping another day shows that day; tapping an item shows its details', () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${other}`) }));
  const panel = screen.getByRole('region', { name: 'ตารางวันที่เลือก' });
  expect(within(panel).queryByText('วันนี้')).toBeNull();
  fireEvent.click(within(panel).getByRole('button', { name: /ทำงาน/ }));
  const detail = screen.getByRole('dialog');
  expect(within(detail).getByText('13:00–17:00')).toBeTruthy();
  expect(within(detail).getByText('ดาร์ท')).toBeTruthy();
  expect(within(detail).getByText('ไม่ซ้ำ')).toBeTruthy();
});

test('there is exactly one way to add a plan', () => {
  renderPage();
  expect(screen.getAllByRole('button', { name: /เพิ่มตาราง/ })).toHaveLength(1);
});

test('busy days show a bar per person and dates together show a heart', () => {
  renderPage();
  const cell = screen.getByRole('button', { name: new RegExp(`^${tk}.*วันนี้`) });
  expect(cell.querySelectorAll('[data-bar="me"]').length).toBe(1);
  expect(cell.querySelector('[data-heart]')).toBeNull();
  const other_ = screen.getByRole('button', { name: new RegExp(`^${other}`) });
  expect(other_.querySelectorAll('[data-bar="partner"]').length).toBe(1);
});
