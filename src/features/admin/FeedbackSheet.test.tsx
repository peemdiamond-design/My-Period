import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
vi.mock('../../lib/firebase', () => ({ db: {} }));
const { FeedbackSheet } = await import('./FeedbackSheet');

HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

test('sends trimmed text with the chosen kind; empty is refused', async () => {
  const send = vi.fn(async () => ({}) as never);
  const onSent = vi.fn();
  render(<FeedbackSheet uid="A" open onClose={() => {}} onSent={onSent} send={send} />);
  const btn = screen.getByRole('button', { name: 'ส่ง' }) as HTMLButtonElement;
  expect(btn.disabled).toBe(true);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
  expect(btn.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: /อยากให้มี/ }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '  โหมดมืดสวยมาก  ' } });
  fireEvent.click(btn);
  await vi.waitFor(() => expect(onSent).toHaveBeenCalled());
  expect(send).toHaveBeenCalledWith('A', 'idea', 'โหมดมืดสวยมาก');
});
