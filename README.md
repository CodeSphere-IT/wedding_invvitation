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
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run deploy:rules` | Deploy `firestore.rules` + `storage.rules` |
| `npm run firebase:emulators` | Run the Firebase emulator suite |

## Firebase

Google sign-in, RSVP, guest wishes, the photo gallery and gift-payment records
run on Firebase (Firestore + Auth + Storage); payments go through PayHere.

```bash
cp .env.example .env.local   # fill in Firebase web config + Admin service account
```

Until `.env.local` is filled in the UI shows a setup notice instead of breaking.
Full walkthrough (creating the project, enabling Google auth, authorised domains,
deploying `firestore.rules` / `storage.rules`, PayHere sandbox vs live):
see [FIREBASE.md](./FIREBASE.md).

## Deployment

Pushes to a feature branch are reviewed through a PR into `development`:

- PR into `development` → CI (lint, typecheck, build) + a Vercel **preview** URL commented on the PR
- Merge into `development` → Vercel **production** deploy

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the one-time Vercel setup (project linking
and the `VERCEL_TOKEN` / `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` secrets) and how to
create the `development` branch.

## Project structure

```
src/
  app/
    layout.tsx    # Root layout + metadata + fonts
    page.tsx      # Home page
    globals.css   # Tailwind CSS entry point
public/           # Static assets (images, music, etc.)
firestore.rules   # Firestore security rules (client writes denied)
storage.rules     # Storage rules (guest uploads into their own folder)
firebase.json     # Firebase CLI config (rules + emulators)
.env.example      # Required environment variables (Firebase, PayHere)
```

## Editing the invitation

- Change content/sections in `src/app/page.tsx`.
- Put photos, music or other assets in `public/` and reference them as `/filename`.
- Global styles and theme tokens live in `src/app/globals.css`.
