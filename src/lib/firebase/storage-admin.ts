import { getStorage } from "firebase-admin/storage";

import { getAdminApp } from "./admin";

/**
 * Which bucket do the photos live in?
 *
 * Firebase projects created after Oct 2024 use `<project>.firebasestorage.app`,
 * older ones `<project>.appspot.com`, and `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
 * may point at either — or at a custom bucket. A wrong bucket name is the most
 * common cause of `storage/unknown` in the browser, so the server probes the
 * candidates once and remembers the one that exists.
 */
type BucketCache = { name: string } | null;

const storageGlobal = globalThis as typeof globalThis & {
  __voworaStorageBucket?: BucketCache;
  __voworaStorageBucketChecked?: boolean;
};

export function storageBucketCandidates(): string[] {
  const app = getAdminApp();
  const projectId = (
    process.env.FIREBASE_ADMIN_PROJECT_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
    app?.options.projectId ??
    ""
  )
    .toString()
    .trim();

  const candidates = [
    (process.env.FIREBASE_ADMIN_STORAGE_BUCKET ?? "").trim(),
    (process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "").trim(),
    projectId ? `${projectId}.firebasestorage.app` : "",
    projectId ? `${projectId}.appspot.com` : "",
  ];

  return [...new Set(candidates.filter(Boolean))];
}

/** The first bucket that exists, or the configured name so errors stay readable. */
export async function getAdminBucket() {
  const app = getAdminApp();
  if (!app) return null;

  const storage = getStorage(app);
  const names = storageBucketCandidates();

  if (storageGlobal.__voworaStorageBucketChecked) {
    const cached = storageGlobal.__voworaStorageBucket;
    return cached ? storage.bucket(cached.name) : names.length ? storage.bucket(names[0]) : null;
  }

  for (const name of names) {
    try {
      const [exists] = await storage.bucket(name).exists();
      if (exists) {
        storageGlobal.__voworaStorageBucket = { name };
        storageGlobal.__voworaStorageBucketChecked = true;
        return storage.bucket(name);
      }
    } catch {
      // Missing permission for `exists()` — try the next candidate.
    }
  }

  storageGlobal.__voworaStorageBucket = null;
  storageGlobal.__voworaStorageBucketChecked = true;

  return names.length ? storage.bucket(names[0]) : null;
}

/** A permanent, token-based download URL — the same shape the browser SDK returns. */
export function downloadUrlFor(bucketName: string, objectPath: string, token: string): string {
  return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(objectPath)}?alt=media&token=${token}`;
}
