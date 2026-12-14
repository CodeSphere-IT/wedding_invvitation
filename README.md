# Wedding Invitation

A Next.js (App Router) project for a digital wedding invitation website.

## Tech stack

- **Next.js 16** (App Router, Turbopack)
- **React 19** + **TypeScript**
- **Tailwind CSS 4**
- ESLint (`eslint-config-next`)

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | Lint the project |

## Project structure

```
src/
  app/
    layout.tsx    # Root layout + metadata + fonts
    page.tsx      # Home page
    globals.css   # Tailwind CSS entry point
public/           # Static assets (images, music, etc.)
```

## Editing the invitation

- Change content/sections in `src/app/page.tsx`.
- Put photos, music or other assets in `public/` and reference them as `/filename`.
- Global styles and theme tokens live in `src/app/globals.css`.
