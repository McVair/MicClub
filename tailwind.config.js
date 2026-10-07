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
        micclub: {
          bg: '#0D0C10',
          card: '#16151A',
          card2: '#212026',
          border: 'rgba(223, 172, 74, 0.25)',
          gold: {
            DEFAULT: '#DFAC4A',
            light: '#FCE0AD',
            dark: '#8E5B12',
          },
          purple: {
            DEFAULT: '#8B2FC9',
            light: '#B44DFF',
          },
          emerald: '#3E8C6E',
          red: '#FF3D6B',
          orange: '#FF7A35',
          text: {
            DEFAULT: '#F4F4F6',
            muted: '#92909C',
            dim: '#5A5863',
          }
        }
      },
      fontFamily: {
        display: ['Bebas Neue', 'Oswald', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
      boxShadow: {
        'glow-gold': '0 0 25px rgba(223, 172, 74, 0.35)',
        'glow-purple': '0 0 25px rgba(139, 47, 201, 0.45)',
        'glow-emerald': '0 0 20px rgba(62, 140, 110, 0.35)',
        'card': '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 16px rgba(223, 172, 74, 0.05)',
      }
    },
  },
  plugins: [],
}
