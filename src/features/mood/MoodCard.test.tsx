import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { newProfile } from '../auth/profile';

const setMyMood = vi.fn(async () => {});
const update = vi.fn(async () => {});
let moods: Record<string, unknown> = {};
let custom: Record<string, string> | undefined;
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'A' }, profile: { ...newProfile({}), nickname: 'พีม', moodEmoji: custom } }) }));
vi.mock('../couple/CoupleProvider', () => ({ useCouple: () => ({ couple: { id: 'c1', members: ['A', 'B'], names: { A: 'พีม', B: 'มิว' }, photos: {}, since: null, status: 'active', moods }, partnerId: 'B', partnerName: 'มิว' }) }));
vi.mock('../couple/coupleRepo', () => ({ coupleRepo: { setMyMood: (...a: unknown[]) => setMyMood(...(a as [])) } }));
vi.mock('../auth/profileRepo', () => ({ profileRepo: { update: (...a: unknown[]) => update(...(a as [])) } }));
vi.mock('../family/FamilyProvider', () => ({ useFamilies: () => ({ families: [], loading: false, byId: () => null }), readMode: () => 'couple', saveMode: () => {} }));
vi.mock('../family/familyRepo', () => ({ familyRepo: {} }));
vi.mock('../../ui/Toast', () => ({ useToast: () => () => {} }));
// jsdom has no <dialog> methods.
HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

const { MoodCard } = await import('./MoodCard');

beforeEach(() => { moods = {}; custom = undefined; setMyMood.mockClear(); update.mockClear(); });

test("shows the partner's live mood, note and when it was set", () => {
  moods = { B: { m: 'sleepy', e: '😴', note: 'นอนก่อนนะ', at: Date.now() - 5 * 60_000 } };
  render(<MoodCard />);
  expect(screen.getByRole('img', { name: 'มิว ง่วง' })).toBeTruthy();
  expect(screen.getByText('นอนก่อนนะ')).toBeTruthy();
  expect(screen.getByText('5 นาทีที่แล้ว')).toBeTruthy();
  expect(screen.getByText('ยังไม่ได้บอก')).toBeTruthy();
});

test('picking a mood saves it with the note and my custom emoji', async () => {
  custom = { love: '😍' };
  render(<MoodCard />);
  fireEvent.click(screen.getByRole('button', { name: 'เปลี่ยนอารมณ์ของฉัน' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'ข้อความสั้นๆ' }), { target: { value: ' คิดถึงนะ ' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /รักนะ/ })); });
  expect(setMyMood).toHaveBeenCalledWith('c1', 'A', expect.objectContaining({ m: 'love', e: '😍', note: 'คิดถึงนะ' }));
});

test('swapping an emoji saves it to my profile', async () => {
  render(<MoodCard />);
  fireEvent.click(screen.getByRole('button', { name: 'เปลี่ยนอารมณ์ของฉัน' }));
  fireEvent.click(screen.getByRole('tab', { name: 'แต่งเอง' }));
  fireEvent.click(screen.getByRole('button', { name: /ยุ่งอยู่/ }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'ใช้ 📚' })); });
  expect(update).toHaveBeenCalledWith('A', { moodEmoji: { busy: '📚' } });
  expect(setMyMood).not.toHaveBeenCalled();
});

test('a mood older than 24 hours is shown faded', () => {
  moods = { B: { m: 'sad', e: '😢', note: '', at: Date.now() - 30 * 3600_000 } };
  const { container } = render(<MoodCard />);
  expect(container.querySelector('.mood-emo.stale')).toBeTruthy();
  expect(screen.getByText('1 วันที่แล้ว')).toBeTruthy();
});
