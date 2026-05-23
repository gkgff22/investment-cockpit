import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: '#131720',
        'surface-2': '#1e2530',
        'surface-3': '#0d0f14',
      },
    },
  },
  plugins: [],
}
export default config
