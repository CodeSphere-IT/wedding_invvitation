import { FieldValue } from "firebase-admin/firestore";

import { getAdminDb } from "@/lib/firebase/admin";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";

const ATTENDING = new Set(["yes", "no", "maybe"]);

type RsvpBody = {
  attending?: unknown;
  guests?: unknown;
  mealPreference?: unknown;
  message?: unknown;
};

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let body: RsvpBody;
  try {
    body = (await request.json()) as RsvpBody;
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const attending = typeof body.attending === "string" ? body.attending : "";
  if (!ATTENDING.has(attending)) {
    return jsonError(400, "attending must be one of: yes, no, maybe.");
  }

  const guests = Number(body.guests ?? 1);
  if (!Number.isInteger(guests) || guests < 1 || guests > 10) {
    return jsonError(400, "guests must be a whole number between 1 and 10.");
  }

  const mealPreference =
    typeof body.mealPreference === "string" ? body.mealPreference.trim().slice(0, 40) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : "";

  const ref = db.collection("rsvps").doc(auth.user.uid);
  const existing = await ref.get();

  await ref.set(
    {
      uid: auth.user.uid,
      displayName: auth.user.name ?? "Guest",
      email: auth.user.email ?? "",
      photoURL: auth.user.picture ?? null,
      attending,
      guests,
      mealPreference,
      message,
      createdAt: existing.exists ? existing.get("createdAt") ?? FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  return jsonOk({ id: ref.id, updated: existing.exists });
}
