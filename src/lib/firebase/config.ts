/**
 * Public Firebase web config (safe to ship to the browser — these values are
 * not secrets, access is controlled by Firestore/Storage security rules).
 */
export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

const env = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/**
 * Returns the web config, or `null` when the env vars have not been filled in
 * yet. Every Firebase entry point checks this so the app renders a setup hint
 * instead of crashing when the project is not configured.
 */
export function getFirebaseWebConfig(): FirebaseWebConfig | null {
  const { apiKey, authDomain, projectId, storageBucket, appId } = env;
  if (!apiKey || !authDomain || !projectId || !storageBucket || !appId) {
    return null;
  }
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId: env.messagingSenderId ?? "",
    appId,
  };
}

export const isFirebaseConfigured = getFirebaseWebConfig() !== null;
