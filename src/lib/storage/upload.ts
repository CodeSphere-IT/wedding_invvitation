"use client";

import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";

import { getFirebaseStorage } from "@/lib/firebase/client";

export type UploadFolder = "templates" | "avatars";

export type UploadOptions = {
  folder: UploadFolder;
  /** Owner uid — the file always lands in `<folder>/<uid>/`. */
  uid: string;
  token: string | null;
  /** `null` while the server uploads (no byte counter), a percentage for the browser SDK. */
  onProgress?: (percent: number | null) => void;
};

export type UploadResult = { url: string; path: string };

type UploadResponse = { ok?: boolean; url?: string; path?: string; error?: string };

/** Turns the SDK's terse `storage/unknown` into something actionable. */
export function describeUploadError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  const text = error instanceof Error ? error.message : String(error);

  if (code === "storage/unknown" || /storage\/unknown/.test(text)) {
    return (
      "Storage rejected the upload (storage/unknown). It is almost always the bucket name or " +
      "Storage not being enabled — run `npm run check:storage`, and check " +
      "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET in .env.local."
    );
  }
  if (code === "storage/unauthorized" || /unauthorized|permission/i.test(text)) {
    return "Storage rules blocked the upload — run `npm run deploy:rules`.";
  }
  if (code === "storage/canceled") return "The upload was cancelled.";
  if (code === "storage/retry-limit-exceeded" || /retry-limit-exceeded|timed out/i.test(text)) {
    return "The upload timed out — check the connection and try again.";
  }
  if (code === "storage/quota-exceeded") return "The Storage quota for this project is full.";

  return text;
}

function extensionOf(file: File): string {
  return (
    (file.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") ||
    (file.type.split("/")[1] ?? "jpg").replace(/[^a-z0-9]/g, "") ||
    "jpg"
  );
}

/**
 * Uploads an image for the signed-in user.
 *
 * 1. **Through our own API** (`/api/upload`, Admin SDK) — no browser CORS, no
 *    Storage rules, no bucket name from the web config. This is the normal path.
 * 2. If the server has no Admin credentials (or the API is unreachable), fall
 *    back to the browser SDK, which needs the Storage rules deployed.
 */
export async function uploadImage(file: File, options: UploadOptions): Promise<UploadResult> {
  let serverMessage: string | null = null;

  try {
    const form = new FormData();
    form.append("file", file);
    form.append("folder", options.folder);
    options.onProgress?.(null);

    const response = await fetch("/api/upload", {
      method: "POST",
      headers: options.token ? { authorization: `Bearer ${options.token}` } : {},
      body: form,
    });

    const payload = (await response.json().catch(() => null)) as UploadResponse | null;

    if (response.ok && payload?.url && payload.path) {
      return { url: payload.url, path: payload.path };
    }

    serverMessage = payload?.error ?? `Upload failed with status ${response.status}`;

    // 400/401/413 mean the request itself is the problem — retrying in the
    // browser would only hide the real answer.
    if (response.status !== 500 && response.status !== 503) {
      throw new Error(serverMessage);
    }
  } catch (error) {
    // `TypeError` = fetch could not reach our own API (offline dev server).
    if (!(error instanceof TypeError)) throw error;
  }

  const storage = getFirebaseStorage();
  if (!storage) {
    throw new Error(serverMessage ?? "Firebase Storage is not configured.");
  }

  const prefix = options.folder === "templates" ? "design" : "avatar";
  const path = `${options.folder}/${options.uid}/${prefix}-${Date.now()}.${extensionOf(file)}`;
  const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });

  return new Promise<UploadResult>((resolve, reject) => {
    task.on(
      "state_changed",
      (snapshot) =>
        options.onProgress?.(
          Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
        ),
      (error) => reject(new Error(describeUploadError(error))),
      async () => {
        try {
          resolve({ url: await getDownloadURL(task.snapshot.ref), path });
        } catch (error) {
          reject(new Error(describeUploadError(error)));
        }
      },
    );
  });
}
