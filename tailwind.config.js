/** SocialPro theme. Neutral graphite + off-white so photos and video previews keep their true colours
 *  (and the app sits comfortably next to dark video editors), one cold red accent, amber for "needs attention". */
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Theme-aware tokens (switch with the .dark class, see src/index.css)
        bg: 'rgb(var(--bg) / <alpha-value>)',
        fg: 'rgb(var(--fg) / <alpha-value>)',
        card: 'rgb(var(--card) / <alpha-value>)',
        mute: 'rgb(var(--muted) / <alpha-value>)',
        edge: 'rgb(var(--line) / <alpha-value>)',
        tint: 'rgb(var(--soft) / <alpha-value>)',
        accent: 'rgb(var(--accent-text) / <alpha-value>)',
        attention: 'rgb(var(--attention-text) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        paper: '#F3F3F0',
        cherry: { DEFAULT: '#E11D48', ink: '#BE123C', light: '#FB7185', soft: '#FFE4E6' },
        amber: { DEFAULT: '#F5A524', ink: '#8A5A00', light: '#F5C04A' },
        muted: '#5B5E66',
        line: '#E3E3DE',
        soft: '#EFEFEA',
        graphite: { 900: '#0F1012', 800: '#1A1B1E', 700: '#232428', 600: '#2C2E33', 400: '#A3A6AD' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Inter Tight"', 'Inter', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      borderRadius: { card: '28px' },
      boxShadow: { card: '0 10px 30px rgba(0,0,0,.05)', lift: '0 20px 44px rgba(0,0,0,.09)' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'none' } },
        morph: {
          '0%,100%': { borderRadius: '42% 58% 63% 37%/45% 40% 60% 55%', transform: 'rotate(0) translateY(0)' },
          '50%': { borderRadius: '60% 40% 38% 62%/58% 55% 45% 42%', transform: 'rotate(25deg) translateY(-12px)' },
        },
      },
      animation: { rise: 'rise .6s cubic-bezier(.2,.7,.2,1) both', morph: 'morph 9s ease-in-out infinite' },
    },
  },
  plugins: [],
};
