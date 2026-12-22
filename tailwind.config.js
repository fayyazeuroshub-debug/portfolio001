/** @type {import('tailwindcss').Config} */
export default {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F6F1E7',
        paper: '#FBF8F2',
        beige: '#E9DFCC',
        sand: '#D9CBB2',
        walnut: { DEFAULT: '#5B3F2A', light: '#8A6446', deep: '#3A281B' },
        olive: { DEFAULT: '#5E6A37', light: '#8C9660', deep: '#3E4724' },
        gold: { DEFAULT: '#C2A165', light: '#E2CC9C', deep: '#8F7138' },
        graphite: { DEFAULT: '#18191B', 2: '#222427', 3: '#2E3034' },
        ink: '#1F1B16',
        // The Dealflow Studio: limestone, plaster, stone, ink, one oxide accent.
        // Warm ivory, graphite ink, one deep green accent (token kept as "oxide" so every use follows).
        st: { bg: '#F2EFE8', paper: '#F9F7F2', stone: '#E3DED4', line: '#D7D1C6', ink: '#1B1D1A', ink2: '#262925', mute: '#5D5E57', oxide: '#1F5A43', 'oxide-light': '#8DBBA5' },
        muted: '#6B6357',
      },
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
        name: ['var(--font-name)', 'system-ui', 'sans-serif'],
      },
      maxWidth: { site: '1320px' },
      screens: { pin: { raw: '(min-width: 768px) and (min-height: 700px)' } },
    },
  },
  plugins: [],
};
