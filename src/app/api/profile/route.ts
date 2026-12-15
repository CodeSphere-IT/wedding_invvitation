import { Timestamp } from "firebase-admin/firestore";

import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { normalizePhone } from "@/lib/sms/phone";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";

function toIso(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return null;
}

function serialize(data: FirebaseFirestore.DocumentData) {
  return {
    uid: String(data.uid ?? ""),
    email: String(data.email ?? ""),
    displayName: String(data.displayName ?? ""),
    photoURL: (data.photoURL as string | null) ?? null,
    phone: (data.phone as string | null) ?? null,
    role: (data.role as "user" | "admin") ?? "user",
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

/** Returns the caller's profile, creating the Firestore mirror on first visit. */
export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  const ref = db.collection("users").doc(auth.user.uid);
  let snapshot = await ref.get();

  if (!snapshot.exists) {
    const now = Timestamp.now();
    await ref.set({
      uid: auth.user.uid,
      email: auth.user.email ?? "",
      displayName: auth.user.name ?? (auth.user.email ?? "Guest").split("@")[0],
      photoURL: auth.user.picture ?? null,
      phone: null,
      role: "user",
      createdAt: now,
      updatedAt: now,
    });
    snapshot = await ref.get();
  }

  return jsonOk({ profile: serialize(snapshot.data() ?? {}) });
}

/** Updates display name and/or photo URL in Firestore and Firebase Auth. */
export async function PATCH(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  const adminAuth = getAdminAuth();
  if (!db || !adminAuth) return jsonError(503, "Firebase Admin is not configured on the server.");

  let body: { displayName?: unknown; photoURL?: unknown; phone?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const update: {
    displayName?: string;
    photoURL?: string | null;
    phone?: string | null;
    updatedAt: Timestamp;
  } = {
    updatedAt: Timestamp.now(),
  };

  if (body.displayName !== undefined) {
    if (typeof body.displayName !== "string") return jsonError(400, "displayName must be a string.");
    const displayName = body.displayName.trim();
    if (displayName.length < 1 || displayName.length > 60) {
      return jsonError(400, "displayName must be between 1 and 60 characters.");
    }
    update.displayName = displayName;
  }

  if (body.photoURL !== undefined) {
    if (body.photoURL !== null && typeof body.photoURL !== "string") {
      return jsonError(400, "photoURL must be a string or null.");
    }
    const photoURL = typeof body.photoURL === "string" ? body.photoURL.trim() : "";
    if (photoURL && !/^https:\/\/.+/.test(photoURL)) {
      return jsonError(400, "photoURL must be an https URL.");
    }
    if (photoURL.length > 600) return jsonError(400, "photoURL is too long.");
    update.photoURL = photoURL || null;
  }

  if (body.phone !== undefined) {
    if (body.phone !== null && typeof body.phone !== "string") {
      return jsonError(400, "phone must be a string or null.");
    }
    const raw = typeof body.phone === "string" ? body.phone.trim() : "";
    if (!raw) {
      update.phone = null;
    } else {
      const normalized = normalizePhone(raw);
      if (!normalized) {
        return jsonError(400, "That phone number does not look right. Use +94 77 123 4567.");
      }
      update.phone = normalized;
    }
  }

  if (
    update.displayName === undefined &&
    update.photoURL === undefined &&
    update.phone === undefined
  ) {
    return jsonError(400, "Nothing to update.");
  }

  const ref = db.collection("users").doc(auth.user.uid);
  await ref.set(update, { merge: true });

  await adminAuth.updateUser(auth.user.uid, {
    ...(update.displayName !== undefined ? { displayName: update.displayName } : {}),
    ...(update.photoURL !== undefined ? { photoURL: update.photoURL ?? undefined } : {}),
  });

  const snapshot = await ref.get();
  return jsonOk({ profile: serialize(snapshot.data() ?? {}) });
}

/** Permanently deletes the Firestore mirror and the Firebase Auth user. */
export async function DELETE(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  const adminAuth = getAdminAuth();
  if (!db || !adminAuth) return jsonError(503, "Firebase Admin is not configured on the server.");

  await db.collection("users").doc(auth.user.uid).delete();
  await adminAuth.deleteUser(auth.user.uid);

  return jsonOk({ deleted: true });
}
