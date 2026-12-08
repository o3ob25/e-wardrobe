/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        oat: '#F6F5F2',
        'oat-dark': '#ECE9E2',
        canvas: '#FFFFFF',
        charcoal: '#18181B',
        'charcoal-soft': '#3F3F46',
        caramel: '#9A5B32',
        'caramel-light': '#B87648',
        'caramel-pale': '#F4EAE2',
        hairline: '#E2DFD7',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans TC"', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', '"Noto Serif TC"', 'Georgia', 'serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        editorial: '0 1px 0 rgba(24, 24, 27, 0.06), 0 8px 24px -12px rgba(24, 24, 27, 0.12)',
        float: '0 12px 32px -10px rgba(24, 24, 27, 0.18)',
      },
    },
  },
  plugins: [],
};
