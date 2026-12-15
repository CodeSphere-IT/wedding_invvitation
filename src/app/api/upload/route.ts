import { randomUUID } from "node:crypto";

import { downloadUrlFor, getAdminBucket, storageBucketCandidates } from "@/lib/firebase/storage-admin";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 25_000;

/** Only these two folders can be written, and only into the caller's own uid. */
const FOLDERS = { templates: "design", avatars: "avatar" } as const;
type Folder = keyof typeof FOLDERS;

function isFolder(value: unknown): value is Folder {
  return value === "templates" || value === "avatars";
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Upload timed out after ${ms}ms`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/** Maps a Storage failure to something a person can act on. */
function describeStorageError(error: unknown): { status: number; message: string } {
  const text = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: unknown })?.code;
  const candidates = storageBucketCandidates().join(", ") || "no bucket configured";

  if (/does not exist|not found|404|Not Found/i.test(text) || code === 404) {
    return {
      status: 503,
      message:
        `The Storage bucket could not be found (tried: ${candidates}). ` +
        "Enable Storage in the Firebase console, or fix NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET — " +
        "run `npm run check:storage` to see which bucket name is right.",
    };
  }

  if (/permission|forbidden|403|denied/i.test(text) || code === 403) {
    return {
      status: 503,
      message:
        "The service account is not allowed to write to Storage. Give it the " +
        "`Storage Admin` role (or `Firebase Admin`) and try again.",
    };
  }

  if (/timed out|ETIMEDOUT|ENOTFOUND|EHOSTUNREACH|ECONNREFUSED/i.test(text)) {
    return {
      status: 503,
      message:
        "Storage could not be reached from the server — check this machine's connection " +
        "(`npm run check:net`).",
    };
  }

  console.error("[api/upload]", error);
  return { status: 500, message: "The image could not be uploaded. Try again in a moment." };
}

/**
 * `POST /api/upload` — multipart form with `file` and `folder` (`templates` or
 * `avatars`). Uploading through the server keeps the browser out of Storage's
 * CORS and rules entirely, which is what `storage/unknown` normally comes from.
 */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "Send the image as multipart/form-data.");
  }

  const folder = form.get("folder");
  if (!isFolder(folder)) {
    return jsonError(400, "`folder` must be `templates` or `avatars`.");
  }

  const file = form.get("file");
  if (!(file instanceof File)) return jsonError(400, "No image was attached.");
  if (!file.type.startsWith("image/")) return jsonError(400, "Please choose an image file.");
  if (file.size === 0) return jsonError(400, "That file is empty.");
  if (file.size > MAX_IMAGE_BYTES) return jsonError(413, "Images must be smaller than 4 MB.");

  const bucket = await getAdminBucket();
  if (!bucket) {
    return jsonError(
      503,
      "Firebase Storage is not configured on the server — the Admin service account is missing.",
    );
  }

  const extension =
    (file.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") ||
    (file.type.split("/")[1] ?? "jpg").replace(/[^a-z0-9]/g, "") ||
    "jpg";

  const objectPath = `${folder}/${auth.user.uid}/${FOLDERS[folder]}-${Date.now()}.${extension}`;
  const token = randomUUID();

  try {
    const buffer = Buffer.from(await file.arrayBuffer());

    await withTimeout(
      bucket.file(objectPath).save(buffer, {
        resumable: false,
        contentType: file.type,
        metadata: {
          cacheControl: "public, max-age=31536000",
          metadata: { firebaseStorageDownloadTokens: token },
        },
      }),
      UPLOAD_TIMEOUT_MS,
    );
  } catch (error) {
    const { status, message } = describeStorageError(error);
    return jsonError(status, message);
  }

  return jsonOk(
    {
      url: downloadUrlFor(bucket.name, objectPath, token),
      path: objectPath,
      bucket: bucket.name,
    },
    201,
  );
}
