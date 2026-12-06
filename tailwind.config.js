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
        graphite: '#0C0D10',
        steel: '#13151A',
        panel: '#1A1D24',
        borderline: '#272B35',
        cyan: {
          industrial: '#38BDF8',
        },
        robo: {
          green: '#22C55E',
          amber: '#F59E0B',
          red: '#EF4444',
        },
      },
      fontFamily: {
        sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
        display: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'hud-cyan': '0 1px 2px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(56, 189, 248, 0.25)',
        'hud-green': '0 1px 2px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(34, 197, 94, 0.25)',
        'hud-amber': '0 1px 2px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(245, 158, 11, 0.28)',
        'hud-red': '0 1px 2px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(239, 68, 68, 0.35)',
      },
    },
  },
  plugins: [],
};