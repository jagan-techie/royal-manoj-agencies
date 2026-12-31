/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#060B16',
        surface: '#0E172B',
        elevated: '#162440',
        accent: {
          DEFAULT: '#F49B5A',
          hover: '#F8B17C',
          deep: '#D4783A',
          muted: 'rgba(244,155,90, 0.16)',
        },
        silver: '#CCD5E3',
        steel: '#96A5BD',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 22px 54px rgba(2, 6, 18, 0.65)',
        glow: '0 1px 2px rgba(2, 6, 18, 0.55), 0 10px 26px -10px rgba(244,155,90, 0.45)',
        'glow-lg': '0 0 0 4px rgba(248,177,124, 0.28)',
      },
      backgroundImage: {
        'brass-metallic': 'linear-gradient(135deg, #FCD0AD 0%, #F49B5A 50%, #D4783A 100%)',
        'carbon-grid':
          'linear-gradient(rgba(244,155,90,0.032) 1px, transparent 1px), linear-gradient(90deg, rgba(244,155,90,0.032) 1px, transparent 1px)',
      },
    },
  },
  plugins: [],
};
