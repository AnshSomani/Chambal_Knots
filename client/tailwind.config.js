/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        linen: '#FAF7F2',
        parchment: '#F3EDE4',
        sand: '#E8E0D5',
        terracotta: {
          DEFAULT: '#B85D3B',
          dark: '#9A4B2D',
          light: '#D98C6E',
          soft: '#F4E5DE',
        },
        charcoal: {
          DEFAULT: '#1F2421',
          muted: '#4B524E',
        },
        sage: {
          DEFAULT: '#6B7F6E',
          dark: '#526355',
          soft: '#EBF0EC',
        },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
