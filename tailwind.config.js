/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Kleinere Radien: ruhiger, weniger „Blasen“
      borderRadius: { xl: '10px', '2xl': '12px', '3xl': '14px' },
      // Farben kommen aus CSS-Variablen → Light/Dark per .dark-Klasse umschaltbar
      colors: {
        sand: {
          light: 'rgb(var(--c-sand-light) / <alpha-value>)',
          DEFAULT: 'rgb(var(--c-sand) / <alpha-value>)',
          dark: 'rgb(var(--c-sand-dark) / <alpha-value>)',
        },
        cream: 'rgb(var(--c-cream) / <alpha-value>)',
        ruby: {
          light: 'rgb(var(--c-ruby-light) / <alpha-value>)',
          DEFAULT: 'rgb(var(--c-ruby) / <alpha-value>)',
          dark: 'rgb(var(--c-ruby-dark) / <alpha-value>)',
        },
        cocoa: {
          DEFAULT: 'rgb(var(--c-text) / <alpha-value>)',
          light: 'rgb(var(--c-text-muted) / <alpha-value>)',
          muted: 'rgb(var(--c-text-dim) / <alpha-value>)',
        },
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        success: 'rgb(var(--c-success) / <alpha-value>)',
        good: 'rgb(var(--c-good) / <alpha-value>)',
        gold: 'rgb(var(--c-gold) / <alpha-value>)',
        // Bereichsfarben: Training = brand, Ernährung = food, Erholung/Schlaf = rest
        food: 'rgb(var(--c-food) / <alpha-value>)',
        rest: 'rgb(var(--c-rest) / <alpha-value>)',
        brand: {
          DEFAULT: 'rgb(var(--c-ruby) / <alpha-value>)',
          dark: 'rgb(var(--c-ruby-dark) / <alpha-value>)',
        },
        // Text auf Akzent-/Brand-Flächen (dunkel beim Gold-Akzent)
        'on-brand': 'rgb(var(--c-on-brand) / <alpha-value>)',
      },
    },
  },
  plugins: [],
}
