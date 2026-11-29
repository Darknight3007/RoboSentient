/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        graphite: '#090D12',
        steel: '#111820',
        panel: '#18232D',
        borderline: '#223242',
        cyan: {
          industrial: '#00D9FF',
        },
        robo: {
          green: '#39FF88',
          amber: '#FFB020',
          red: '#FF4545',
        },
      },
      fontFamily: {
        sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
        display: ['Rajdhani', 'IBM Plex Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'hud-cyan': '0 0 18px -4px rgba(0, 217, 255, 0.25)',
        'hud-green': '0 0 18px -4px rgba(57, 255, 136, 0.25)',
        'hud-amber': '0 0 18px -4px rgba(255, 176, 32, 0.28)',
        'hud-red': '0 0 20px -4px rgba(255, 69, 69, 0.35)',
      },
    },
  },
  plugins: [],
};
