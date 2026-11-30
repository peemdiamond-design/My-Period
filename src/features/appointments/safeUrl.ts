/** Partner-supplied links: only plain https URLs (no javascript:, no CR/LF for .ics). */
export function safeHttpsUrl(url: string | undefined): string | undefined {
  if (!url || /[\r\n\s]/.test(url) || !/^https:\/\//i.test(url)) return undefined;
  try { return new URL(url).protocol === 'https:' ? url : undefined; } catch { return undefined; }
}
