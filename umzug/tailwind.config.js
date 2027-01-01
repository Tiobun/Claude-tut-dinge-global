/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        decke: { DEFAULT: '#1D3B63', light: '#35588A' }, // Packdecken-Blau
        halle: { DEFAULT: '#DCE4EA', dark: '#B9C6D0' }, // Hintergrund
        pappe: { DEFAULT: '#CDA06B', dark: '#A67A48' },
        edding: { DEFAULT: '#17191E', soft: '#4A545F' },
        gurt: '#FFCE1F', // Spanngurt-Gelb, nur für die Hauptaktion
        warnung: '#A82414',
      },
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        marker: ['"Permanent Marker"', 'cursive'],
      },
    },
  },
  plugins: [],
}
