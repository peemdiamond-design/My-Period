import type { Config } from 'tailwindcss';

const v = (name: string) => `var(--${name})`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { sans: ['Anuphan', 'system-ui', 'sans-serif'] },
      colors: {
        bg: v('bg'), ink: v('ink'), muted: v('muted'), card: v('card'), line: v('card-border'),
        accent: v('accent'), 'hero-ink': v('hero-ink'), 'pill-bg': v('pill-bg'), 'pill-ink': v('pill-ink'),
        ok: v('ok'), 'ok-bg': v('ok-bg'), warn: v('warn'), 'warn-bg': v('warn-bg'),
        me: v('me'), her: v('her'), 'me-mark': v('me-mark'), 'her-mark': v('her-mark'), both: v('both'), 'on-accent': v('on-accent'), danger: v('danger'), 'danger-bg': v('danger-bg'),
      },
      backgroundImage: { hero: v('hero') },
      boxShadow: { card: v('shadow'), lift: v('shadow-lift') },
      borderRadius: { card: '20px' },
    },
  },
} satisfies Config;
