import { render, screen } from '@testing-library/react';
import { keyOf, addDaysKey, today } from '../../lib/dates';
import { PartnerCycleCalendar } from './PartnerCycleCalendar';
import type { ShareSummary } from './shareSummary';

const tk = keyOf(today());
const s: ShareSummary = {
  name: 'Dart', updatedAt: '', avgCycle: 28, avgPeriod: 3, lastStart: tk, lastEnd: addDaysKey(tk, 1),
  nextStarts: [addDaysKey(tk, 28)], fertile: [], periodDays: [tk, addDaysKey(tk, 1)],
};

test('shows the partner\'s logged period days, read-only, with today marked', () => {
  render(<PartnerCycleCalendar summary={s} />);
  const grid = screen.getByRole('grid', { name: 'ปฏิทินรอบเดือนของ Dart' });
  const cell = screen.getByRole('gridcell', { name: new RegExp(`^${tk}, ประจำเดือน, วันนี้`) });
  expect(grid.contains(cell)).toBe(true);
  expect(grid.querySelectorAll('button').length).toBe(0);   // days are not editable
});

test('without a shared calendar it renders nothing', () => {
  const { container } = render(<PartnerCycleCalendar summary={{ ...s, periodDays: undefined }} />);
  expect(container.textContent).toBe('');
});
