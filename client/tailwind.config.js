/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        military: {
          50: '#f0f4f0',
          100: '#d9e4d9',
          200: '#b3c9b3',
          300: '#8cad8c',
          400: '#669266',
          500: '#4a6b4a',
          600: '#3d5a3d',
          700: '#2f472f',
          800: '#223422',
          900: '#152115',
        },
      },
    },
  },
  plugins: [],
}
