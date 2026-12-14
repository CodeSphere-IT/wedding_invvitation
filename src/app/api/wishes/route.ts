import { FieldValue } from "firebase-admin/firestore";

import { getAdminDb } from "@/lib/firebase/admin";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let body: { message?: unknown };
  try {
    body = (await request.json()) as { message?: unknown };
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 1 || message.length > 280) {
    return jsonError(400, "message must be between 1 and 280 characters.");
  }

  // Light abuse guard: max 5 wishes per guest per hour.
  const recent = await db
    .collection("wishes")
    .where("uid", "==", auth.user.uid)
    .where("createdAt", ">", new Date(Date.now() - 60 * 60 * 1000))
    .limit(5)
    .get();

  if (recent.size >= 5) {
    return jsonError(429, "You have posted several wishes already — please try again later.");
  }

  const created = await db.collection("wishes").add({
    uid: auth.user.uid,
    displayName: auth.user.name ?? "Guest",
    photoURL: auth.user.picture ?? null,
    message,
    createdAt: FieldValue.serverTimestamp(),
  });

  return jsonOk({ id: created.id }, 201);
}
