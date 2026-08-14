/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './embed-demo.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  darkMode: 'class',
  important: '#vanimo-chat-root',
  corePlugins: {
    // Avoid resetting styles on the host website (vanimoftz.com.pg).
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#07111f',
          2: '#0e1c30',
          3: '#152a45',
        },
        paper: {
          DEFAULT: '#f7f8fa',
          2: '#eef1f5',
          3: '#e2e8f0',
        },
        gold: {
          DEFAULT: '#c9a227',
          2: '#a8861c',
          soft: '#e8d48a',
        },
        teal: {
          DEFAULT: '#1a7a8c',
          2: '#146272',
        },
        sea: {
          DEFAULT: '#1a4d6e',
          2: '#0f3a54',
        },
        mute: '#6b7a8f',
        line: '#d5dde8',
        'on-dark': {
          DEFAULT: '#e8eef6',
          mute: '#9aabc0',
        },
        crimson: {
          DEFAULT: '#b71c24',
          2: '#8f151c',
        },
      },
      fontFamily: {
        sans: ['Outfit', 'system-ui', 'sans-serif'],
        display: ['Syne', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        widget: '18px',
        portal: '8px',
      },
      boxShadow: {
        portal: '0 20px 48px rgba(7, 17, 31, 0.16)',
      },
    },
  },
  plugins: [],
};
