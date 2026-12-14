# Firebase + PayHere setup

The invitation uses Firebase for **Google sign-in**, **RSVP**, **guest wishes**,
**photo gallery** and Firestore records for gift payments. Payments themselves
are handled by **PayHere** (Sri Lanka) — Firebase has no payment product.

## Architecture

```
Browser (client SDK, public config)          Server (Firebase Admin SDK)
─────────────────────────────────            ──────────────────────────
Google sign-in (firebase/auth)      ──ID token──►  /api/rsvp        → rsvps/{uid}
Reads: wishes, photos, own RSVP                  /api/wishes      → wishes/{id}
Uploads: Storage wedding-photos/{uid}/**  ──────►  /api/photos      → photos/{id}
PayHere checkout redirect                        /api/payments/create  → payments/{orderId}
                                                 /api/payments/notify  (PayHere webhook)
```

Writes never happen from the browser, so `firestore.rules` denies all client
writes. Only these reads are public/owner-scoped.

| File | Purpose |
| --- | --- |
| `src/lib/firebase/config.ts` | Reads `NEXT_PUBLIC_FIREBASE_*`, tells the UI whether Firebase is configured |
| `src/lib/firebase/client.ts` | Lazy browser SDK singletons (auth / firestore / storage) |
| `src/lib/firebase/admin.ts` | Server-only Admin SDK (service account) |
| `src/lib/firebase/verify.ts` | Bearer-token verification helper for API routes |
| `src/components/firebase/AuthProvider.tsx` | Google sign-in context (`useAuth()`) |
| `src/app/api/*` | All writes (RSVP, wishes, photo metadata, payments) |
| `src/lib/payments/payhere.ts` | PayHere hash generation + webhook signature check |
| `firestore.rules`, `storage.rules` | Deployable security rules |

## 1. Create the Firebase project

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project**.
2. **Build → Authentication → Get started → Google → Enable** (set a support email).
3. **Authentication → Settings → Authorized domains**: keep `localhost`, and add
   your Vercel domains (`your-app.vercel.app`, plus the custom domain if any).
   > Preview hosts like `3000-xxxx.e2b.app` cannot be authorised (Firebase does
   > not support wildcards), so Google sign-in only works on `localhost` or on
   > your deployed domain. Open the preview in a new tab and use a deployed
   > environment for auth testing.
4. **Build → Firestore Database → Create database** (production mode, pick a region close to Sri Lanka, e.g. `asia-south1`).
5. **Build → Storage → Get started** (same region).

## 2. Web config → `.env.local`

Project settings → **General → Your apps → Web app (</>)** → copy the config:

```bash
cp .env.example .env.local
```

```dotenv
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef
```

Restart `npm run dev` after editing env files. Until these are set, the UI shows
a "Firebase is not connected yet" card instead of crashing.

## 3. Service account → server env

Project settings → **Service accounts → Generate new private key** → open the JSON:

```dotenv
FIREBASE_ADMIN_PROJECT_ID=your-project
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
```

Keep the `\n` escapes exactly as they appear in the JSON — the app converts them
back. These three values are **secrets**: never add a `NEXT_PUBLIC_` prefix, and
add them to Vercel (Project → Settings → Environment Variables) as well.

## 4. Deploy the security rules

```bash
npx firebase-tools login
# put your project id in .firebaserc (replace REPLACE_WITH_YOUR_FIREBASE_PROJECT_ID)
npx firebase-tools deploy --only firestore:rules,storage
```

Rules summary:

- `rsvps/{uid}`: the guest can read their own document; writes denied (server only).
- `wishes`, `photos`: world-readable, writes denied.
- `payments/{orderId}`: readable by the owner; writes denied.
- Storage `wedding-photos/{uid}/**`: public read, upload only into your own
  folder, images only, max 8 MB.

## 5. PayHere (gifts)

1. Create a PayHere merchant account → **Domains & Credentials**.
2. Local testing: use the sandbox (`PAYHERE_MODE=sandbox`) and a public HTTPS
   tunnel for the webhook, e.g. `ngrok http 3000`, then set
   `NEXT_PUBLIC_APP_URL=https://<tunnel-host>`.
3. Production: `PAYHERE_MODE=live` and `NEXT_PUBLIC_APP_URL=https://your-domain`.

```dotenv
PAYHERE_MERCHANT_ID=1210000
PAYHERE_MERCHANT_SECRET=...
PAYHERE_MODE=sandbox
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

PayHere posts the result to
`{NEXT_PUBLIC_APP_URL}/api/payments/notify`, which verifies `md5sig` before
marking `payments/{orderId}.status` as `paid`. The merchant secret never leaves
the server. PayHere's dashboard must be able to reach that URL, so `localhost`
will not receive live notifications.

## 6. Optional: local emulators

```bash
npx firebase-tools emulators:start
```

Ports are configured in `firebase.json` (Auth 9099, Firestore 8080, Storage 9199,
UI 4000). The client SDK connects to the emulators only if you explicitly wire
`connectAuthEmulator`/`connectFirestoreEmulator` — add that to
`src/lib/firebase/client.ts` behind an env flag if you want emulator-only dev.

## Collections created

| Collection | Written by | Contents |
| --- | --- | --- |
| `rsvps` | `/api/rsvp` | one doc per guest, keyed by Firebase UID |
| `wishes` | `/api/wishes` | public message board (max 5 wishes/hour/guest) |
| `photos` | `/api/photos` | metadata + download URL for Storage uploads |
| `payments` | `/api/payments/*` | order id, amount, status (`pending`/`paid`/`failed`/`cancelled`) |

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Firebase is not configured" card | `NEXT_PUBLIC_*` values missing in `.env.local`, or dev server not restarted |
| `auth/unauthorized-domain` | Add the domain in Authentication → Settings → Authorized domains |
| Sign-in popup blocked in preview | Popups are blocked inside embedded previews; open the app in a new tab |
| `Firebase Admin is not configured on the server` (503) | `FIREBASE_ADMIN_*` values missing / private key newlines broken |
| `Missing or insufficient permissions` | Rules not deployed (`firebase deploy --only firestore:rules,storage`) |
| Photo upload 403 | File must be an image < 8 MB and the guest must be signed in |
| Payment stays `pending` | PayHere could not reach `/api/payments/notify` (needs public HTTPS URL) |
