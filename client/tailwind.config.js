/** Palette from the brief: beige, dark brown, white, charcoal, muted gold. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        beige: { 50: '#faf6ef', 100: '#f4ede0', 200: '#e9dcc4', 300: '#d9c6a3' },
        brown: { 400: '#8a6a52', 500: '#6e4f3a', 600: '#573d2c', 700: '#42301f', 800: '#33241a', 900: '#251a12' },
        gold: { 300: '#d4b86a', 400: '#c4a24f', 500: '#b0903f', 600: '#8f7330' },
        charcoal: { 500: '#4a4744', 600: '#3a3835', 700: '#2e2c2a', 800: '#242321' },
      },
      fontFamily: {
        serif: ['"Source Serif 4"', 'Georgia', 'Cambria', 'serif'],
        sans: ['"Public Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
