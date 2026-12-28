/** Identidad compartida por web y escritorio (el móvil repite estos valores en apps/mobile/src/tema.ts). */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        marca: { 50: '#eef4fa', 100: '#d6e4f1', 200: '#adc8e2', 500: '#2f6ea6', 600: '#25598a', 700: '#1f4e79', 800: '#193f62', 900: '#12304b' },
        tinta: { DEFAULT: '#1b232b', suave: '#5b6673' }, borde: '#d8dee5', fondo: '#f4f6f8',
      },
      fontFamily: { sans: ['"Segoe UI"', 'system-ui', '-apple-system', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'] },
    },
  },
};
