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
const adminPrivateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

export const isFirebaseAdminConfigured = Boolean(
  adminProjectId && adminClientEmail && adminPrivateKey,
);

let cachedApp: App | null = null;

export function getAdminApp(): App | null {
  if (cachedApp) return cachedApp;
  if (!isFirebaseAdminConfigured) return null;

  cachedApp = getApps().length
    ? getApp()
    : initializeApp({
        credential: cert({
          projectId: adminProjectId,
          clientEmail: adminClientEmail,
          privateKey: adminPrivateKey,
        }),
      });

  return cachedApp;
}

export function getAdminDb(): Firestore | null {
  const app = getAdminApp();
  return app ? getFirestore(app) : null;
}

export function getAdminAuth(): Auth | null {
  const app = getAdminApp();
  return app ? getAuth(app) : null;
}
