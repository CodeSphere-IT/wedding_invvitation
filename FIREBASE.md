# Firebase setup

This app uses Firebase for **authentication** (Google + email/password) and keeps
a `users/{uid}` profile document in **Firestore**. Profile photos live in
**Storage**. All writes go through server routes using the Admin SDK, so the
browser never gets write access.

## Architecture

```
Browser (public web config)                    Server (Admin SDK, secrets)
───────────────────────────                    ──────────────────────────
login / register / reset   (firebase/auth)
dashboard  ← route guard (client)     ──ID token──►  GET    /api/profile   read + create mirror
profile page (avatar upload → Storage) ──ID token──►  PATCH  /api/profile   name + photo
settings page                          ──ID token──►  DELETE /api/profile   delete account
```

| File | Purpose |
| --- | --- |
| `src/lib/firebase/config.ts` | Reads `NEXT_PUBLIC_FIREBASE_*`, reports whether the project is configured |
| `src/lib/firebase/client.ts` | Lazy browser SDK singletons (auth / firestore / storage) |
| `src/lib/firebase/admin.ts` | Server-only Admin SDK bootstrap (service account) |
| `src/lib/firebase/verify.ts` | Bearer-token verification for API routes |
| `src/components/auth/AuthProvider.tsx` | `useAuth()` — Google, email/password, reset, verification |
| `src/components/auth/AuthGuard.tsx` | Redirects unauthenticated visitors to `/login` |
| `src/app/api/profile/route.ts` | GET / PATCH / DELETE profile (Admin SDK) |
| `firestore.rules`, `storage.rules` | Deployable security rules |

## 1. Create the project

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project**.
2. **Authentication → Get started**, then enable both providers:
   - **Google** (pick a support email)
   - **Email/Password** (leave "Email link" disabled)
3. **Authentication → Settings → Authorized domains**: `localhost` is there by
   default; add your production domain (e.g. `your-app.vercel.app`, custom domain).
   > Sandbox preview hosts (`3000-xxxx.e2b.app`) can't be authorised — Firebase
   > has no wildcard support. Test sign-in on `localhost` or a deployed domain.
4. **Firestore Database → Create database** → **Standard edition** → location
   `asia-south1` (Mumbai, closest to Sri Lanka) → **production mode**.
   Verify afterwards with `npm run check:firestore` (needs step 3's service
   account first): it reads `users`, writes and deletes a `_health` test doc,
   and explains `NOT_FOUND` (database missing), `PERMISSION_DENIED` (IAM/API)
   or a malformed private key.
5. **Storage → Get started** (same region) for profile photos.

## 2. Web config → `.env.local`

```bash
cp .env.example .env.local
```

Project settings → **General → Your apps → Web app (</>)**:

```dotenv
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef
```

Restart the dev server afterwards. Until then the UI shows a "Firebase is not
configured" notice instead of failing.

Verify what you have so far:

```bash
npm run check:firebase
```

It prints ✓/!/✗ per variable, flags leftover placeholders, catches a broken
private key (missing `\n` escapes) and warns when the browser project id and the
Admin project id don't match. Exit code 1 = something still needs fixing.

## 3. Service account → server env

Project settings → **Service accounts → Generate new private key**:

```dotenv
FIREBASE_ADMIN_PROJECT_ID=your-project
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
```

Keep the `\n` escapes exactly as they appear in the JSON. These are secrets: no
`NEXT_PUBLIC_` prefix, and add them to Vercel → Settings → Environment Variables.

**Easier — let the CLI do the escaping** (recommended on Windows/PowerShell, where
quoting a private key by hand usually breaks):

```bash
npm run setup:service-account -- "C:\Users\you\Downloads\wedding-2130c-firebase-adminsdk-fbsvc-xxxx.json"
npm run setup:service-account -- "<file.json>" --dry-run   # preview only
```

It reads `project_id`, `client_email` and `private_key` from the JSON, rewrites
the three `FIREBASE_ADMIN_*` lines in `.env.local` (converting the key's newlines
to `\n` escapes, single line), and prints what it changed. The checker accepts
either the escaped single-line key or a real multi-line quoted one.

## 4. Deploy the rules

```bash
# put your project id in .firebaserc (or run: firebase use --add)
npm run deploy:rules
```

- `users/{uid}` — readable by its owner only, **no client writes**.
- `users/{uid}/guests/{id}` — **no client access at all**; the dashboard reads and
  writes guests through `/api/guests` (Admin SDK).
- `templates/{id}` — **no client access**; the public gallery reads published
  designs through `/api/templates` (Admin SDK).
- `avatars/{uid}/**` — public read, owner-only upload, images < 4 MB.
- `templates/{uid}/**` — public read, owner-only upload/delete, images < 4 MB
  (invitation design previews). **Re-deploy the rules** after pulling this change:
  `npm run deploy:rules`.

## 5. What happens on sign-up

1. Firebase Auth creates the user (email/password or Google) and sends a
   verification email for the password flow.
2. The first dashboard visit calls `GET /api/profile`, which creates
   `users/{uid}` (`displayName`, `photoURL`, `role: "user"`, timestamps).
3. Profile edits are written through `PATCH /api/profile`, which also updates the
   Firebase Auth record so the ID token carries the new name/photo.

## 6. The guest list

`/dashboard/guests` saves the wedding guest list into
`users/{uid}/guests/{id}`:

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | required, ≤ 120 characters |
| `phone` | string \| null | E.164 (`+94771234567`) — `0771234567` and `+94 77 123 4567` are normalised |
| `rsvp` | `joining` \| `not_sure` \| `cannot` | the three dropdown answers |
| `note` | string | ≤ 500 characters, the "leave a note" box |
| `createdAt`, `updatedAt` | Timestamp | server clock |

`POST /api/guests` accepts one guest (`{ name, phone, rsvp, note }`) or a list
(`{ guests: [...] }`, up to 200 per save) and writes them in a single batch
commit. A phone number that is already saved **updates that guest instead of
duplicating** it, so re-pasting a list is safe. `PATCH` changes one guest
(RSVP dropdown, note, name, phone) and `DELETE /api/guests?id=…` removes one.

## 7. Invitation designs

`/dashboard/templates` lets a couple add a wedding invitation design; `/templates`
is the public gallery of everything with `published: true`.

`templates/{id}`:

| Field | Type | Notes |
| --- | --- | --- |
| `ownerUid`, `ownerName` | string | who added it — only the owner can edit or delete |
| `title` | string | ≤ 90 characters |
| `description` | string | ≤ 300 characters |
| `category` | slug | `traditional`, `seal_envelope`, `floral`, `modern`, `hindu_tamil`, `islamic`, `church`, `beach` |
| `priceLkr` | number | 0 – 5,000,000, displayed as `Rs 5,000` |
| `features` | string[] | `music`, `editable`, `cover`, `video`, `guest_names` |
| `imageUrl`, `imagePath` | string | Storage download URL + path (`templates/{uid}/design-…jpg`) |
| `published` | boolean | hidden designs stay in the dashboard only |
| `createdAt`, `updatedAt` | Timestamp | server clock |

The preview image goes **through the app**: `POST /api/upload` (multipart,
Admin SDK) writes it to `templates/{uid}/design-…` and returns a token-based
download URL, then `POST /api/templates` validates the fields, checks the path
belongs to the caller and writes the Firestore document. Profile photos use the
same route (`folder=avatars`). Each account can keep 50 designs. The gallery
filters on `published` only, so no composite index is needed.

Uploading server-side means the browser never talks to Storage directly: no
CORS, no Storage rules and no bucket name from the web config are involved. If
the server has no Admin credentials the client falls back to the browser SDK
(that path needs `npm run deploy:rules`).

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Firebase is not configured" card | `NEXT_PUBLIC_*` missing in `.env.local`, or dev server not restarted |
| `auth/unauthorized-domain` | Add the domain under Authentication → Settings → Authorized domains |
| `auth/invalid-credential` | Wrong email/password, or an email/password account that was created via Google |
| Reset email never arrives | Check spam; the sender is `noreply@<project>.firebaseapp.com` until you customise templates |
| `503 Firebase Admin is not configured` | `FIREBASE_ADMIN_*` env vars missing or the private key newlines are broken |
| Avatar / design upload 403 | Must be signed in, image file, < 4 MB, path `avatars/{uid}/...` or `templates/{uid}/...` |
| `storage/unknown` on upload | Wrong bucket name or Storage not enabled — run `npm run check:storage`; fix `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` and restart `npm run dev` |
| `Missing or insufficient permissions` | Rules not deployed — `npm run deploy:rules` |
| Popup blocked in preview | Popups blocked in embedded frames: open the app in a new tab |

## Local emulators (optional)

```bash
npm run firebase:emulators   # Auth 9099, Firestore 8080, Storage 9199, UI 4000
```

The client SDK only talks to emulators if you wire
`connectAuthEmulator` / `connectFirestoreEmulator` / `connectStorageEmulator`
inside `src/lib/firebase/client.ts`.

## When Firestore cannot be reached

Symptom in the terminal:

```
Error: 14 UNAVAILABLE: No connection established.
Last error: Error: connect EHOSTUNREACH 142.250.182.74:443
    at GET (src/app/api/profile/route.ts:34:28)
```

The app could not open a connection to `firestore.googleapis.com`. The code and
the keys are fine — **this machine cannot reach Google's endpoint**. From now on
the API answers `503` with a one-line explanation within 8 seconds instead of
retrying for ~45 s and dumping a gRPC stack trace.

Start with:

```powershell
npm run check:net      # DNS + TCP 443 for Firestore / Auth / Storage
```

| What you see | Fix |
| --- | --- |
| Nothing resolves / everything ✗ | No internet, or a VPN/proxy is in the way. Turn the VPN off, try a mobile hotspot. |
| DNS works, TCP fails | Firewall or the network blocks the port. Windows: allow **Node.js** for Private **and** Public networks. |
| `EHOSTUNREACH` on one specific IP | Corporate / campus network dropping gRPC. Force plain HTTPS — in `.env.local`: `FIRESTORE_PREFER_REST=true`, then restart `npm run dev`. |
| Still blocked, or you are offline | Use the emulators: `npm run firebase:emulators`, then `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` and `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` in `.env.local`. The Admin SDK talks to them automatically. |
| Only the deployed site fails | The Vercel function cannot reach Firestore either — check Vercel → Deployment → Runtime Logs, and that the Admin env vars are set (`npm run env:push`). |

`FIRESTORE_PREFER_REST=true` is also worth pushing to Vercel if the deployed app
shows the same error (`npm run env:push -- .env.local all`).
