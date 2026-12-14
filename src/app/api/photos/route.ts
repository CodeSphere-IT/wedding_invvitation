import { FieldValue } from "firebase-admin/firestore";

import { getAdminDb } from "@/lib/firebase/admin";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let body: { storagePath?: unknown; downloadURL?: unknown; caption?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const storagePath = typeof body.storagePath === "string" ? body.storagePath : "";
  const downloadURL = typeof body.downloadURL === "string" ? body.downloadURL : "";
  const caption = typeof body.caption === "string" ? body.caption.trim().slice(0, 140) : "";

  // Guests may only register files inside their own folder.
  if (!storagePath.startsWith(`wedding-photos/${auth.user.uid}/`)) {
    return jsonError(403, "storagePath must live under your own upload folder.");
  }

  if (!/^https:\/\//.test(downloadURL)) {
    return jsonError(400, "downloadURL must be an https URL.");
  }

  const created = await db.collection("photos").add({
    uid: auth.user.uid,
    displayName: auth.user.name ?? "Guest",
    storagePath,
    downloadURL,
    caption,
    createdAt: FieldValue.serverTimestamp(),
  });

  return jsonOk({ id: created.id }, 201);
}
