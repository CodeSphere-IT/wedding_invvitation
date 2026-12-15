import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/**
 * Server-side credentials. Create a service account in
 * Firebase console → Project settings → Service accounts → Generate new private key,
 * then copy `project_id`, `client_email` and `private_key` into the env vars below.
 * Never expose these to the browser (no NEXT_PUBLIC_ prefix).
 */
const adminProjectId =
  process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const adminClientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const adminPrivateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\\\n/g, "\n");

export const isFirebaseAdminConfigured = Boolean(
  adminProjectId && adminClientEmail && adminPrivateKey,
);

/**
 * Some networks (corporate proxies, campus wifi, some ISPs) drop the HTTP/2
 * gRPC stream that Firestore uses by default. `FIRESTORE_PREFER_REST=true`
 * makes the Admin SDK talk plain HTTPS instead, which usually works.
 * `FIRESTORE_EMULATOR_HOST` (set by `npm run firebase:emulators`) is honoured
 * by the SDK automatically.
 */
const preferRest = (process.env.FIRESTORE_PREFER_REST ?? "").trim().toLowerCase() === "true";
export const usingFirestoreEmulator = Boolean((process.env.FIRESTORE_EMULATOR_HOST ?? "").trim());

let cachedApp: App | null = null;
let settingsApplied = false;

export function getAdminApp(): App | null {
  if (cachedApp) return cachedApp;
  if (!isFirebaseAdminConfigured && !usingFirestoreEmulator) return null;

  cachedApp = getApps().length
    ? getApp()
    : initializeApp({
        ...(isFirebaseAdminConfigured
          ? {
              credential: cert({
                projectId: adminProjectId,
                clientEmail: adminClientEmail,
                privateKey: adminPrivateKey,
              }),
            }
          : { projectId: adminProjectId ?? "demo-vowora" }),
      });

  return cachedApp;
}

export function getAdminDb(): Firestore | null {
  const app = getAdminApp();
  if (!app) return null;

  const db = getFirestore(app);

  // Settings can only be applied once per Firestore instance.
  if (!settingsApplied) {
    db.settings({
      ignoreUndefinedProperties: true,
      ...(preferRest ? { preferRest: true } : {}),
    });
    settingsApplied = true;
  }

  return db;
}

export function getAdminAuth(): Auth | null {
  const app = getAdminApp();
  // The Auth emulator can verify tokens without a service account.
  if (!app || (!isFirebaseAdminConfigured && !process.env.FIREBASE_AUTH_EMULATOR_HOST)) return null;
  return getAuth(app);
}
