/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#08090A',
        surface: '#0F1113',
        surface2: '#14171A',
        elevated: '#1A1D21',
        ink: '#F3F1EA',
        ink2: '#A9AEA7',
        muted: '#6E746E',
        accent: '#C8F065',
        gold: '#E7B45A',
        ok: '#6EDC9B',
        warn: '#F0B14A',
        danger: '#FF7061',
        line: 'rgba(243,241,234,0.08)',
        lineStrong: 'rgba(243,241,234,0.17)',
      },
      fontFamily: {
        sans: ['Geist', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'ui-serif', 'serif'],
        mono: ['"Geist Mono"', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        '2xs': ['11px', '16px'],
      },
      borderRadius: {
        card: '16px',
      },
      boxShadow: {
        panel: '0 1px 0 rgba(243,241,234,0.04) inset, 0 24px 64px -40px rgba(0,0,0,0.9)',
        lift: '0 32px 90px -30px rgba(0,0,0,0.95)',
      },
      keyframes: {
        pulseSoft: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
        riseIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        ticker: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        pulseSoft: 'pulseSoft 1.8s ease-in-out infinite',
        riseIn: 'riseIn 0.6s cubic-bezier(0.22,1,0.36,1) both',
      },
    },
  },
  plugins: [],
};
