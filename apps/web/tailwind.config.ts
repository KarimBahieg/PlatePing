import type { Config } from 'tailwindcss';

const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

/** Every colour resolves to a CSS variable defined in globals.css (see DESIGN.md §2). */
export default {
  content: ['./src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight: { DEFAULT: v('ink'), 800: v('ink-2'), 700: v('ink-3') },
        electric: { DEFAULT: v('focus'), 600: v('cobalt'), 400: v('cobalt-400'), 100: v('slate-200'), 50: v('slate-100') },
        cobalt: { DEFAULT: v('cobalt'), 400: v('cobalt-400'), 300: v('cobalt-300') },
        violet: { DEFAULT: v('violet'), 500: v('violet-500'), 400: v('violet-400'), 300: v('violet-300') },
        signal: { DEFAULT: v('signal'), 700: v('success'), 100: v('success-bg') },
        cloud: v('cloud'),
        success: v('success'), warning: v('warning'), danger: v('danger'), info: v('info'),
      },
      fontFamily: {
        display: ['var(--font-display)', 'var(--font-arabic)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-body)', 'var(--font-arabic)', 'system-ui', 'sans-serif'],
        plate: ['var(--font-plate)', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        display: ['clamp(2.75rem, 7.2vw, 6rem)', { lineHeight: '0.98', letterSpacing: '-0.035em', fontWeight: '800' }],
        h1: ['clamp(2rem, 4.4vw, 3.5rem)', { lineHeight: '1.06', letterSpacing: '-0.03em' }],
        h2: ['clamp(1.75rem, 3.4vw, 2.75rem)', { lineHeight: '1.08', letterSpacing: '-0.025em' }],
        h3: ['1.25rem', { lineHeight: '1.3' }],
      },
      backgroundImage: { 'brand-gradient': 'var(--g-brand)' },
      boxShadow: { glow: '0 0 0 1px rgb(var(--c-white) / .08), 0 18px 60px -20px rgb(var(--c-violet) / .55)', plate: '0 1px 0 rgb(var(--c-white) / .7) inset, 0 10px 30px -12px rgb(var(--c-ink) / .55)' },
      keyframes: { rise: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } } },
      animation: { rise: 'rise .35s ease-out both' },
    },
  },
  plugins: [],
} satisfies Config;
