/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
        },
        surface: {
          DEFAULT: '#0f0f1a',
          card:    '#1a1a2e',
          hover:   '#252540',
          border:  '#2d2d4e',
        },
        accent: {
          cyan:    '#06b6d4',
          emerald: '#10b981',
          amber:   '#f59e0b',
          rose:    '#f43f5e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-radial':  'radial-gradient(var(--tw-gradient-stops))',
        'gradient-primary': 'linear-gradient(135deg, #7c3aed, #06b6d4)',
        'gradient-card':    'linear-gradient(135deg, rgba(124,58,237,0.1), rgba(6,182,212,0.05))',
        'noise':            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.03'/%3E%3C/svg%3E\")",
      },
      animation: {
        'float':           'float 6s ease-in-out infinite',
        'glow':            'glow 2s ease-in-out infinite alternate',
        'slide-up':        'slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-down':      'slideDown 0.3s ease-out',
        'fade-in':         'fadeIn 0.4s ease-out',
        'scale-in':        'scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'shimmer':         'shimmer 2s linear infinite',
        'pulse-ring':      'pulseRing 1.5s cubic-bezier(0.215, 0.61, 0.355, 1) infinite',
        'gradient-shift':  'gradientShift 4s ease infinite',
        'bounce-in':       'bounceIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'spin-slow':       'spin 8s linear infinite',
        'counter':         'counter 1s ease-out forwards',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%':      { transform: 'translateY(-12px)' },
        },
        glow: {
          '0%':   { boxShadow: '0 0 5px rgba(124,58,237,0.3), 0 0 10px rgba(124,58,237,0.1)' },
          '100%': { boxShadow: '0 0 20px rgba(124,58,237,0.6), 0 0 40px rgba(124,58,237,0.2)' },
        },
        slideUp: {
          '0%':   { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%':   { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
        scaleIn: {
          '0%':   { opacity: '0', transform: 'scale(0.9)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' },
        },
        pulseRing: {
          '0%':   { transform: 'scale(0.95)', boxShadow: '0 0 0 0 rgba(124,58,237,0.4)' },
          '70%':  { transform: 'scale(1)',    boxShadow: '0 0 0 10px rgba(124,58,237,0)' },
          '100%': { transform: 'scale(0.95)', boxShadow: '0 0 0 0 rgba(124,58,237,0)' },
        },
        gradientShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%':      { backgroundPosition: '100% 50%' },
        },
        bounceIn: {
          '0%':   { opacity: '0', transform: 'scale(0.3)' },
          '50%':  { opacity: '1', transform: 'scale(1.05)' },
          '70%':  { transform: 'scale(0.9)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      boxShadow: {
        'glow-purple': '0 0 20px rgba(124,58,237,0.3)',
        'glow-cyan':   '0 0 20px rgba(6,182,212,0.3)',
        'card':        '0 4px 24px rgba(0,0,0,0.4)',
        'card-hover':  '0 8px 40px rgba(0,0,0,0.6), 0 0 20px rgba(124,58,237,0.1)',
        'inner-glow':  'inset 0 1px 0 rgba(255,255,255,0.05)',
      },
    },
  },
  plugins: [],
}
