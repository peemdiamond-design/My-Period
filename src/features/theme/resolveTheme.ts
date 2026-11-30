export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (mode === 'system') return prefersDark ? 'dark' : 'light';
  return mode;
}

export const THEME_STORAGE_KEY = 'ff_theme';
export const THEME_BG: Record<ResolvedTheme, string> = { light: '#FFF8F4', dark: '#16132B' };
