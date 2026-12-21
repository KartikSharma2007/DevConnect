/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          light: '#E7F8FA',
          DEFAULT: '#08A6B8',
          dark: '#087F8F',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      backgroundImage: {
        grid: 'linear-gradient(to right, rgba(11,18,32,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(11,18,32,0.05) 1px, transparent 1px)',
      },
      backgroundSize: {
        grid: '42px 42px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.05)',
        'card-hover': '0 8px 24px -8px rgba(15, 23, 42, 0.12)',
        lg2: '0 20px 48px -12px rgba(15, 23, 42, 0.16)',
      },
      borderRadius: {
        xl2: '18px',
      },
      maxWidth: {
        content: '1160px',
      },
    },
  },
  plugins: [],
}