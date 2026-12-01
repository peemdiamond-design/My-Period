import { bangkokDay, bannerActive, needsReload, parseConfig, quotaAlerts, validateRequest, type AdminRequest } from './model';

const req = (over: Partial<AdminRequest>): AdminRequest => ({ action: 'lookup', target: 'a@b.co', by: 'ADM', status: 'queued', createdAt: 1, ...over });

test('parseConfig survives missing or malformed data', () => {
  expect(parseConfig(undefined)).toEqual({ banner: null, maintenance: { on: false, message: '' }, minBuild: 0 });
  expect(parseConfig({ banner: 'x', maintenance: 3, minBuild: 'nope' })).toEqual({ banner: null, maintenance: { on: false, message: '' }, minBuild: 0 });
  expect(parseConfig({ banner: { text: ' ปิดปรับปรุงคืนนี้ ', tone: 'warn', until: 99 }, maintenance: { on: true, message: 'm' }, minBuild: 5 }))
    .toEqual({ banner: { text: 'ปิดปรับปรุงคืนนี้', tone: 'warn', until: 99 }, maintenance: { on: true, message: 'm' }, minBuild: 5 });
  expect(parseConfig({ banner: { text: '   ' } }).banner).toBeNull();
  expect(parseConfig({ banner: { text: 'hi', tone: 'loud' } }).banner).toEqual({ text: 'hi', tone: 'info', until: null });
});

test('bannerActive respects until', () => {
  const c = parseConfig({ banner: { text: 'hi', until: 100 } });
  expect(bannerActive(c, 99)).toBe(true);
  expect(bannerActive(c, 100)).toBe(false);
  expect(bannerActive(parseConfig({ banner: { text: 'hi' } }), 1e15)).toBe(true);
  expect(bannerActive(parseConfig({}), 1)).toBe(false);
});

test('needsReload only when the running build is known and older', () => {
  expect(needsReload(10, 5)).toBe(true);
  expect(needsReload(5, 5)).toBe(false);
  expect(needsReload(0, 5)).toBe(false);
  expect(needsReload(10, 0)).toBe(false); // unknown build (dev): never loop
});

test('bangkokDay uses UTC+7', () => {
  expect(bangkokDay(Date.UTC(2026, 10, 30, 16, 59))).toBe('2026-11-30');
  expect(bangkokDay(Date.UTC(2026, 10, 30, 17, 0))).toBe('2026-12-01');
});

test('validateRequest', () => {
  expect(validateRequest(req({}))).toBeNull();
  expect(validateRequest(req({ target: 'not-an-email' }))).toMatch(/อีเมล/);
  expect(validateRequest(req({ action: 'unpair', target: 'ABC234' }))).toBeNull();
  expect(validateRequest(req({ action: 'unpair', target: ' ' }))).toMatch(/รหัสคู่/);
  expect(validateRequest(req({ action: 'deleteUser', target: 'a@b.co' }))).toMatch(/ยืนยัน/);
  expect(validateRequest(req({ action: 'deleteUser', target: 'a@b.co', confirm: 'a@b.com' }))).toMatch(/ยืนยัน/);
  expect(validateRequest(req({ action: 'deleteUser', target: 'a@b.co', confirm: 'a@b.co' }))).toBeNull();
  expect(validateRequest(req({ action: 'nuke' as never }))).toMatch(/คำสั่ง/);
});

test('quotaAlerts fire at 70 %', () => {
  expect(quotaAlerts({ reads: 34_999, writes: 0, deletes: 0 })).toEqual([]);
  expect(quotaAlerts({ reads: 35_000, writes: 14_000, deletes: 1 })).toEqual(['reads', 'writes']);
});
