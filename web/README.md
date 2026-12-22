# Website

The one-page site for The Grandmaster Test. Vite, React, TypeScript, Tailwind and Framer Motion.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run lint      # oxlint
```

All numbers on the page come from `src/data/*.json`, which `python experiment/run_all.py` writes. Nothing is typed in by hand.

Optional: copy `.env.example` to `.env` and add Supabase credentials to switch on the anonymous human study. Without them that section stays hidden.
