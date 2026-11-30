import { pickActiveCouple } from './pickCouple';

const c = (id: string, createdAt: number) => ({ id, createdAt });

test('one or zero couples pass through', () => {
  expect(pickActiveCouple([])).toEqual({ keep: null, extras: [] });
  expect(pickActiveCouple([c('a', 5)])).toEqual({ keep: c('a', 5), extras: [] });
});

test('when two active couples exist the oldest is kept and the rest are extras', () => {
  const r = pickActiveCouple([c('new', 20), c('old', 10), c('mid', 15)]);
  expect(r.keep?.id).toBe('old');
  expect(r.extras.map((x) => x.id).sort()).toEqual(['mid', 'new']);
});

test('a couple still waiting for its server timestamp sorts last', () => {
  expect(pickActiveCouple([c('pending', Number.NaN), c('old', 10)]).keep?.id).toBe('old');
});
