# Vowora — login + dashboard

**Vowora** — a wedding planning workspace. A production-shaped Next.js app:
**Firebase authentication** (Google + email/password), a **protected dashboard**,
profile editing with photo upload, and account settings. Deployed to Vercel through GitHub Actions.

## Features

- **Sign in / sign up** — Google one-tap button *and* email + password, with
  email verification, password reset, and friendly error messages
- **Protected dashboard** — sidebar + top bar shell, responsive drawer on mobile
- **Overview** — welcome card, email-verification banner, account summary
- **Guests & RSVP** — save the whole guest list (name, phone, RSVP, note) one at a
  time or paste 200 at once; every answer is stored in `users/{uid}/guests`
- **Templates** — add your own wedding invitation design (preview image upload,
  category, price, features); published designs appear in the public gallery at
  `/templates`
- **Messages** — SMS composer with live preview, per-customer history and cost
- **Profile** — display name + avatar upload to Firebase Storage (4 MB, images only)
- **Settings** — resend verification, password reset link, sign out, delete account
- **Secure by default** — writes go through API routes verified with the Admin SDK;
  Firestore/Storage rules deny client writes

## Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | public | Redirects to `/dashboard` or `/login` |
| `/login` | public | Google + email/password sign-in |
| `/register` | public | Create an account, sends verification email |
| `/forgot-password` | public | Sends a password reset link |
| `/dashboard` | signed in | Overview |
| `/templates` | public | Public gallery of invitation designs |
| `/templates/*.html` | public | Animated starter invitations (static, no build step) — `public/templates/` |
| `/dashboard/guests` | signed in | Guest list, bulk save, RSVP + notes |
| `/dashboard/templates` | signed in | Add / edit / publish invitation designs |
| `/dashboard/messages` | signed in | SMS composer + per-customer history |
| `/dashboard/profile` | signed in | Name + photo |
| `/dashboard/settings` | signed in | Verification, password, danger zone |
| `GET/PATCH/DELETE /api/profile` | bearer token | Profile read / update / account deletion |
| `GET/POST/PATCH/DELETE /api/guests` | bearer token | Guest list — bulk save, RSVP, notes, removal |
| `GET /api/templates` | public | Published designs (`?mine=1` + token → your own) |
| `POST/PATCH/DELETE /api/templates` | bearer token | Add / edit / publish / remove a design |
| `POST /api/upload` | bearer token | Image upload (Admin SDK) for design previews and avatars |
| `GET/POST /api/sms` | bearer token | SMS history / send |

## Getting started

```bash
npm install
cp .env.example .env.local     # Firebase web config + Admin service account
npm run dev                    # http://localhost:3000
```

Follow [FIREBASE.md](./FIREBASE.md) to create the project, enable the Google and
Email/Password providers, and deploy `firestore.rules` / `storage.rules`.
Then check your config: `npm run check:firebase`.

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_*` | browser | Firebase web config (public) |
| `FIREBASE_ADMIN_PROJECT_ID` | server | Admin SDK |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | server | Admin SDK |
| `FIREBASE_ADMIN_PRIVATE_KEY` | server | Admin SDK private key (`\n` escaped) |
| `SMS_PROVIDER` | server | `mock` (default) / `notify` / `textlk` / `twilio` — see [SMS.md](SMS.md) |
| `SMS_SENDER_ID`, `SMS_RATE_LKR` | server | Sender ID and per-segment price used for the estimate |
| `NOTIFY_*`, `TEXTLK_*`, `TWILIO_*` | server | Provider credentials (only the chosen provider's are needed) |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run setup:service-account` | Write the Admin credentials from a downloaded service-account `.json` into `.env.local` (no manual key pasting) |
| `npm run check:firebase` | Verify `.env.local` has every Firebase value (and that it's not a placeholder) |
| `npm run check:firestore` | Probe Firestore with the service account (read + write + delete test doc) |
| `npm run check:storage` | Find the real Storage bucket + prove the service account can write (fixes `storage/unknown`) |
| `npm run check:brand` | Show the product name / footer the app will render (the name is a constant — `src/lib/brand.ts`) |
| `npm run check:sms` | Show the active SMS provider and whether its credentials are set |
| `npm run check:net` | DNS + TCP 443 probe for Firestore / Auth / Storage ("can this machine reach Firebase?") |
| `npm run env:push` | Push every variable from `.env.local` to the Vercel project (`--dry-run` to preview) |
| `npm run deploy:rules` | Deploy Firestore + Storage rules |
| `npm run firebase:emulators` | Firebase emulator suite |

## Project structure

```
src/
  app/
    (auth)/               # login, register, forgot-password (shared centred layout)
    dashboard/            # protected area: overview, profile, settings
    api/profile/          # GET / PATCH / DELETE profile (Admin SDK)
    layout.tsx            # <AuthProvider> + metadata
  components/
    auth/                 # AuthProvider, AuthGuard, GoogleButton
    dashboard/            # DashboardShell, Overview
    profile/ settings/    # forms
  lib/
    firebase/             # config, client SDK, admin SDK, token verification
    api.ts brand.ts
firestore.rules storage.rules firebase.json .firebaserc
```

## Deployment

PR into `development` → CI + Vercel preview URL on the PR; merge → production
deploy. See [DEPLOYMENT.md](./DEPLOYMENT.md) for the one-time Vercel setup and
the required secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
