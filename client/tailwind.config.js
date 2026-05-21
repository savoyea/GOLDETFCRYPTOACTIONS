/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: { DEFAULT: '#0d1117', 1: '#161b22', 2: '#1c2128', 3: '#21262d' },
        border:  { DEFAULT: '#30363d', dim: '#21262d' },
        gold:    { DEFAULT: '#f0c040', dim: '#b8902a', glow: 'rgba(240,192,64,0.15)' },
        bull:    '#3fb950',
        bear:    '#f85149',
        neutral: '#8b949e',
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
