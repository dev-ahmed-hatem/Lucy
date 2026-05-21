import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        ink: {
          950: '#070709',
          900: '#0a0a0d',
          800: '#101015',
          700: '#16161d',
        },
        brand: {
          50: '#faf5ff',
          400: '#c084fc',
          500: '#a855f7',
          600: '#9333ea',
        },
        accent: {
          pink: '#ec4899',
          fuchsia: '#d946ef',
          violet: '#8b5cf6',
        },
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #8b5cf6 0%, #d946ef 50%, #ec4899 100%)',
        'gradient-brand-soft':
          'linear-gradient(135deg, rgba(139,92,246,0.18) 0%, rgba(217,70,239,0.14) 50%, rgba(236,72,153,0.18) 100%)',
        glass: 'linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(255,255,255,0.06), 0 30px 60px -20px rgba(139,92,246,0.35)',
        'glow-sm': '0 0 0 1px rgba(255,255,255,0.06), 0 8px 24px -8px rgba(139,92,246,0.45)',
      },
      animation: {
        'gradient-pan': 'gradient-pan 14s ease infinite',
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
        'fade-in': 'fade-in 0.35s ease-out',
        'slide-up': 'slide-up 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        'gradient-pan': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.6', transform: 'scale(0.92)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
