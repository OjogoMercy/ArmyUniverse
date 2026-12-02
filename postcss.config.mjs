// Tailwind v4 through PostCSS: the setup Next.js documents. Next tracks this
// pipeline correctly in its build cache (the old custom Turbopack loader
// could serve a stale globals.css after edits, locally and on Vercel).
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
