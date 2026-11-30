import { vi } from 'vitest';
import { applySync } from './timetableRepo';

vi.mock('../../lib/firebase', () => ({ db: {} }));

test('applySync puts adds and updates, removes the rest, and reports counts', async () => {
  const put = vi.fn(async (_id: string, _item: unknown) => {}), remove = vi.fn(async (_id: string) => {});
  const item = { owner: 'A' } as never;
  const res = await applySync({ add: [['a', item]], update: [['b', item], ['c', item]], remove: ['d'] }, { put, remove });
  expect(put.mock.calls.map((c) => c[0])).toEqual(['a', 'b', 'c']);
  expect(remove).toHaveBeenCalledWith('d');
  expect(res).toEqual({ added: 1, updated: 2, removed: 1 });
});
