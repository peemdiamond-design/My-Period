import { safeHttpsUrl } from './safeUrl';

test('only https links are allowed', () => {
  expect(safeHttpsUrl('https://maps.app.goo.gl/abc')).toBe('https://maps.app.goo.gl/abc');
  expect(safeHttpsUrl('javascript:alert(1)')).toBeUndefined();
  expect(safeHttpsUrl('JaVaScRiPt:alert(1)')).toBeUndefined();
  expect(safeHttpsUrl('http://example.com')).toBeUndefined();
  expect(safeHttpsUrl('https://x.com/\r\nBEGIN:VEVENT')).toBeUndefined();
  expect(safeHttpsUrl(undefined)).toBeUndefined();
});
