/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#011d3b',
          800: '#022852',
          700: '#033c7a',
          600: '#044e9e'
        },
        brand: {
          blue: '#045edb',
          light: '#38bdf8',
          cyan: '#0284c7',
          teal: '#0d9488'
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'sans-serif'],
        heading: ['Outfit', 'sans-serif']
      }
    },
  },
  plugins: [],
}
