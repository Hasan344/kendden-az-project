/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['Georgia', 'serif'],
      },
      colors: {
        forest: {
          50:  '#f0f7f0',
          100: '#dceddc',
          200: '#bcdcbc',
          300: '#8fc48f',
          400: '#5fa65f',
          500: '#3d8b3d',
          600: '#2d6e2d',
          700: '#255825',
          800: '#1e451e',
          900: '#183918',
        },
        earth: {
          50:  '#faf7f2',
          100: '#f2ebe0',
          200: '#e4d5be',
          300: '#d2b896',
          400: '#bc9570',
          500: '#a87a54',
          600: '#8f6244',
          700: '#744e38',
          800: '#5e3f30',
          900: '#4e352a',
        },
        bark:  '#2c1810',
        cream: '#fefdf8',
      },
    },
  },
  plugins: [],
}
