import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import type { Timetable } from './model';

const tt: Timetable = {
  semester: { id: 't1', label: '2/2569', start: '2027-01-12', end: '2027-05-08', offDays: [] },
  courses: {
    c1: { code: 'CN201', name: 'Data Structures', color: '#E5484D', private: false, sessions: { s1: { day: 1, start: '09:30', end: '12:30', room: '401', kind: 'lecture' } }, exams: { e1: { date: '2027-03-03' } } },
    c2: { code: 'CN202', name: 'Circuits', color: '#0090FF', private: false, sessions: { s1: { day: 3, start: '13:30', end: '16:30', kind: 'lab' } }, exams: {} },
  },
  archived: [],
};
let couple: object | null = { id: 'c1', members: ['A', 'B'] };
const save = vi.fn(async () => {});

vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'A' }, profile: { nickname: 'พีม' } }) }));
vi.mock('../couple/CoupleProvider', () => ({ useCouple: () => ({ couple, partnerId: couple ? 'B' : null, partnerName: 'ดาร์ท' }) }));
vi.mock('../calendar/busyRepo', () => ({ useBusy: () => [], busyRepo: { put: vi.fn(async () => {}), remove: vi.fn(async () => {}) } }));
vi.mock('./timetableRepo', async (orig) => ({ ...(await orig<typeof import('./timetableRepo')>()), useTimetable: () => ({ timetable: tt, loaded: true }), timetableRepo: { save: (...a: unknown[]) => save(...(a as [])) } }));
vi.mock('../../ui/Toast', () => ({ useToast: () => () => {} }));
vi.mock('../../lib/firebase', () => ({ db: {} }));

HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

const { TimetablePage } = await import('./TimetablePage');
const renderPage = () => render(<MemoryRouter><TimetablePage /></MemoryRouter>);

beforeEach(() => { couple = { id: 'c1', members: ['A', 'B'] }; save.mockClear(); });

test('day chips show only that day\'s classes', () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'วันจันทร์' }));
  const day = screen.getByRole('region', { name: 'คาบเรียนของวันที่เลือก' });
  expect(within(day).getByText(/CN201/)).toBeTruthy();
  expect(within(day).queryByText(/CN202/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'วันพุธ' }));
  expect(within(screen.getByRole('region', { name: 'คาบเรียนของวันที่เลือก' })).getByText(/CN202/)).toBeTruthy();
});

test('a class that ends before it starts is refused', () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: '+ เพิ่มวิชา' }));
  const dlg = screen.getByRole('dialog');
  fireEvent.change(within(dlg).getByLabelText('ชื่อวิชา'), { target: { value: 'Physics' } });
  fireEvent.change(within(dlg).getAllByLabelText('เริ่ม')[0], { target: { value: '13:00' } });
  fireEvent.change(within(dlg).getAllByLabelText('จบ')[0], { target: { value: '12:00' } });
  fireEvent.click(within(dlg).getByRole('button', { name: 'บันทึกวิชา' }));
  expect(within(dlg).getByText('เวลาจบต้องหลังเวลาเริ่ม')).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});

test('without a partner the timetable still works but cannot sync yet', () => {
  couple = null;
  renderPage();
  const btn = screen.getByRole('button', { name: 'จับคู่ก่อนถึงจะลงปฏิทินได้' }) as HTMLButtonElement;
  expect(btn.disabled).toBe(true);
});

test('sync shows what will change before applying', () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'ลงปฏิทินทั้งเทอม' }));
  expect(screen.getByText('เพิ่ม 3 · แก้ 0 · ลบ 0')).toBeTruthy();
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('paste from reg: review lists the courses and blocks import until class times are set', () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'วางจาก reg มธ.' }));
  const dlg = screen.getByRole('dialog');
  fireEvent.change(within(dlg).getByLabelText(/ข้อความจากหน้าตารางเรียน/), { target: { value: readFileSync(join(__dirname, '__fixtures__/reg-sample.txt'), 'utf8') } });
  fireEvent.click(within(dlg).getByRole('button', { name: 'อ่านตาราง' }));
  expect(within(dlg).getByText(/เจอ 7 วิชา/)).toBeTruthy();
  // CN201 and CN202 already exist in the fixture timetable? only CN201 does → skipped.
  expect(within(dlg).getByText(/มีในตารางแล้ว/)).toBeTruthy();
  fireEvent.click(within(dlg).getByRole('button', { name: /นำเข้า \d+ วิชา/ }));
  expect(within(dlg).getByRole('alert').textContent).toMatch(/ใส่เวลาเรียนให้ครบ/);
  expect(save).not.toHaveBeenCalled();
});
