/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html','./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand:   '#6d28d9',
        cyan:    '#0891b2',
        amber:   '#d97706',
        danger:  '#dc2626',
        success: '#16a34a',
        pink:    '#db2777',
        bg:      '#060612',
        surface: '#0c0c20',
        card:    '#111128',
        border:  '#1c1c38',
        muted:   '#44446a',
        text:    '#dde4f0',
      },
      fontFamily: {
        sans:    ['"Figtree"','system-ui','sans-serif'],
        display: ['"Instrument Serif"','Georgia','serif'],
        mono:    ['"Fira Code"','monospace'],
      },
    }
  },
  plugins: [],
}
