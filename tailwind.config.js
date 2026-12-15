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
        st: { bg: '#ECE8E1', paper: '#F7F5F0', stone: '#DDD7CC', line: '#CEC7BB', ink: '#16181B', ink2: '#24272B', mute: '#5C5852', oxide: '#9A3A20', 'oxide-light': '#D9896B' },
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
