/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // ── Brand teal (primary) ──────────────────────────
        primary: {
          50:  '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
        // ── Sidebar deep teal ─────────────────────────────
        sidebar: {
          DEFAULT: '#134e4a',
          light:   '#0f766e',
          border:  '#115e59',
          accent:  '#2dd4bf',
        },
        // ── Amber accent ──────────────────────────────────
        amber: {
          50:  '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
        },
        // ── Medical semantic ──────────────────────────────
        medical: {
          critical: '#dc2626',
          urgent:   '#f59e0b',
          moderate: '#3b82f6',
          low:      '#16a34a',
        },
        status: {
          active:   '#22c55e',
          inactive: '#f87171',
          pending:  '#fbbf24',
          approved: '#22c55e',
          rejected: '#f87171',
        },
        // ── Ink (no black) ────────────────────────────────
        ink: {
          DEFAULT: '#334155',
          mid:     '#475569',
          light:   '#64748b',
          muted:   '#94a3b8',
        },
      },
      fontFamily: {
        sans:    ['DM Sans', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['DM Serif Display', 'Georgia', 'serif'],
        mono:    ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      borderRadius: {
        'sm':  '6px',
        DEFAULT: '8px',
        'md':  '12px',
        'lg':  '16px',
        'xl':  '24px',
        '2xl': '32px',
      },
      boxShadow: {
        'soft':  '0 1px 3px rgba(15,145,145,0.06), 0 4px 16px rgba(15,145,145,0.08)',
        'float': '0 8px 32px rgba(15,145,145,0.14)',
        'glow':  '0 0 20px rgba(20,184,166,0.25)',
        'teal':  '0 4px 14px rgba(15,145,145,0.3)',
        'inset-sm': 'inset 0 1px 3px rgba(15,145,145,0.1)',
      },
      animation: {
        'fade-in':    'fadeIn 0.4s ease-out both',
        'slide-up':   'slideUp 0.35s ease-out both',
        'slide-down': 'slideDown 0.35s ease-out both',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'spin-slow':  'spin 2.5s linear infinite',
        'bounce-slow':'bounce 2s infinite',
        'shake':      'shake 0.4s ease-in-out',
        'shimmer':    'shimmer 1.4s infinite',
      },
      keyframes: {
        fadeIn:   { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        slideUp:  { from: { opacity: '0', transform: 'translateY(20px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        slideDown:{ from: { opacity: '0', transform: 'translateY(-20px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        shake:    { '0%, 100%': { transform: 'translateX(0)' }, '25%': { transform: 'translateX(-5px)' }, '75%': { transform: 'translateX(5px)' } },
        shimmer:  { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      screens: {
        'xs':  '475px',
        'sm':  '640px',
        'md':  '768px',
        'lg':  '1024px',
        'xl':  '1280px',
        '2xl': '1536px',
        '3xl': '1920px',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
  future: {
    hoverOnlyWhenSupported: true,
  },
  darkMode: 'class',
};
