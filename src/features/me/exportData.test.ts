import { buildExport } from './exportData';

const fixture = {
  uid: 'A',
  profile: { nickname: 'Peem' },
  cycle: { entries: { '2026-11-01': { isPeriod: true, isSex: false, note: 'my note' } }, settings: { cycleLength: 28 } },
  couple: { id: 'c1', members: ['A', 'B'], names: { A: 'Peem', B: 'Dart' } },
  busy: [
    { id: 'b1', owner: 'A', title: 'เรียน', private: false },
    { id: 'b2', owner: 'B', title: 'partnerPrivateNote', private: true },
    { id: 'b3', owner: 'B', title: 'ทำงาน', private: false },
  ],
  appts: [{ id: 'a1', title: 'ดินเนอร์' }],
  complaints: [{ id: 'c1', text: 'x' }],
  agreements: [{ id: 'g1', text: 'y' }],
  thanks: [{ id: 't1', text: 'z' }],
};

test('export includes my private data plus shared couple data', () => {
  const out = buildExport(fixture, new Date('2026-11-30T00:00:00Z'));
  expect(out).toMatchObject({ app: 'fanflow', version: 1, exportedAt: '2026-11-30T00:00:00.000Z' });
  expect(out.data.cycle).toEqual(fixture.cycle);
  expect(out.data.appointments).toHaveLength(1);
  expect(out.data.busy.map((b: { id: string }) => b.id)).toEqual(['b1', 'b3']);
});

test("export never contains the partner's private busy titles", () => {
  expect(JSON.stringify(buildExport(fixture, new Date()))).not.toContain('partnerPrivateNote');
});
