import { Timestamp } from "firebase-admin/firestore";

import { getAdminDb } from "@/lib/firebase/admin";
import { FirestoreUnavailableError, withFirestore } from "@/lib/firebase/guard";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";
import {
  DEFAULT_RSVP,
  LIST_LIMIT,
  MAX_BULK_GUESTS,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  isRsvpStatus,
  normalizeGuest,
  type Guest,
  type GuestInput,
} from "@/lib/guests/schema";
import { normalizePhone } from "@/lib/sms/phone";

/** Firestore allows 30 values in a `where(…, "in", …)` filter. */
const LOOKUP_CHUNK = 30;

function handleRouteError(scope: string, error: unknown) {
  if (error instanceof FirestoreUnavailableError) {
    console.warn(`[${scope}] ${error.message}`);
    return jsonError(503, error.message);
  }
  console.error(`[${scope}]`, error);
  return jsonError(500, "Unexpected server error. Try again in a moment.");
}

function toIso(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return null;
}

function serialize(id: string, data: FirebaseFirestore.DocumentData): Guest {
  return {
    id,
    name: String(data.name ?? ""),
    phone: (data.phone as string | null) ?? null,
    rsvp: isRsvpStatus(data.rsvp) ? data.rsvp : DEFAULT_RSVP,
    note: String(data.note ?? ""),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

type GuestsCollection = FirebaseFirestore.CollectionReference<FirebaseFirestore.DocumentData>;

async function listGuests(ref: GuestsCollection): Promise<Guest[]> {
  const snapshot = await withFirestore(() =>
    ref.orderBy("createdAt", "desc").limit(LIST_LIMIT).get(),
  );
  return snapshot.docs.map((doc) => serialize(doc.id, doc.data()));
}

/** Every saved guest of the caller, newest first. */
export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  const ref = db.collection("users").doc(auth.user.uid).collection("guests");

  try {
    const guests = await listGuests(ref);
    return jsonOk({ guests, count: guests.length });
  } catch (error) {
    return handleRouteError("api/guests:GET", error);
  }
}

/**
 * Saves one guest (`{ name, phone, rsvp, note }`) or a whole list
 * (`{ guests: [...] }`). A phone number that is already saved updates that
 * guest instead of creating a duplicate.
 */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let body: { guests?: unknown; name?: unknown; phone?: unknown; rsvp?: unknown; note?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const raw = Array.isArray(body.guests) ? body.guests : [body];
  if (raw.length === 0) return jsonError(400, "Add at least one guest.");
  if (raw.length > MAX_BULK_GUESTS) {
    return jsonError(400, `Save at most ${MAX_BULK_GUESTS} guests at a time.`);
  }

  const valid: GuestInput[] = [];
  const rejected: string[] = [];
  for (const item of raw) {
    const result = normalizeGuest(item);
    if (result.ok) valid.push(result.guest);
    else rejected.push(result.error);
  }
  if (valid.length === 0) {
    return jsonError(400, rejected[0] ?? "No valid guests in that request.");
  }

  // Same person twice in one save → keep one.
  const unique = new Map<string, GuestInput>();
  for (const guest of valid) {
    unique.set(guest.phone || `name:${guest.name.toLowerCase()}`, guest);
  }
  const guests = [...unique.values()];

  const ref = db.collection("users").doc(auth.user.uid).collection("guests");

  try {
    // Which of these phone numbers already belong to a guest?
    const phones = guests.map((guest) => guest.phone).filter((phone) => phone.length > 0);
    const existing = new Map<string, string>();
    for (let index = 0; index < phones.length; index += LOOKUP_CHUNK) {
      const chunk = phones.slice(index, index + LOOKUP_CHUNK);
      const snapshot = await withFirestore(() => ref.where("phone", "in", chunk).get());
      for (const doc of snapshot.docs) {
        existing.set(String(doc.data().phone ?? ""), doc.id);
      }
    }

    const now = Timestamp.now();
    const batch = db.batch();
    let created = 0;
    let updated = 0;

    for (const guest of guests) {
      const base = {
        name: guest.name,
        phone: guest.phone || null,
        rsvp: guest.rsvp,
        updatedAt: now,
      };

      const existingId = guest.phone ? existing.get(guest.phone) : undefined;
      if (existingId) {
        // Merge, and never wipe a note that is already saved with an empty one.
        batch.set(
          ref.doc(existingId),
          guest.note ? { ...base, note: guest.note } : base,
          { merge: true },
        );
        updated += 1;
      } else {
        batch.set(ref.doc(), { ...base, note: guest.note, createdAt: now });
        created += 1;
      }
    }

    await withFirestore(() => batch.commit());

    return jsonOk({ created, updated, rejected, guests: await listGuests(ref) });
  } catch (error) {
    return handleRouteError("api/guests:POST", error);
  }
}

/** Updates one guest — `{ id, name?, phone?, rsvp?, note? }`. */
export async function PATCH(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let body: {
    id?: unknown;
    name?: unknown;
    phone?: unknown;
    rsvp?: unknown;
    note?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  if (typeof body.id !== "string" || !body.id) {
    return jsonError(400, "`id` must be the guest document id.");
  }

  const patch: Record<string, unknown> = {};

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    if (!name) return jsonError(400, "The name cannot be empty.");
    if (name.length > MAX_NAME_LENGTH) {
      return jsonError(400, `Names are limited to ${MAX_NAME_LENGTH} characters.`);
    }
    patch.name = name;
  }

  if (body.phone !== undefined) {
    const raw = typeof body.phone === "string" ? body.phone.trim() : "";
    if (!raw) {
      patch.phone = null;
    } else {
      const phone = normalizePhone(raw);
      if (!phone) {
        return jsonError(400, "That phone number does not look right. Use 0771234567.");
      }
      patch.phone = phone;
    }
  }

  if (body.rsvp !== undefined) {
    if (!isRsvpStatus(body.rsvp)) {
      return jsonError(400, "`rsvp` must be joining, not_sure or cannot.");
    }
    patch.rsvp = body.rsvp;
  }

  if (body.note !== undefined) {
    patch.note = typeof body.note === "string" ? body.note.trim().slice(0, MAX_NOTE_LENGTH) : "";
  }

  if (Object.keys(patch).length === 0) {
    return jsonError(400, "Nothing to update.");
  }

  const ref = db.collection("users").doc(auth.user.uid).collection("guests").doc(body.id);

  try {
    const snapshot = await withFirestore(() => ref.get());
    if (!snapshot.exists) return jsonError(404, "That guest no longer exists.");

    patch.updatedAt = Timestamp.now();
    await withFirestore(() => ref.update(patch));

    return jsonOk({ guest: serialize(body.id as string, { ...snapshot.data(), ...patch }) });
  } catch (error) {
    return handleRouteError("api/guests:PATCH", error);
  }
}

/** Removes one guest — `DELETE /api/guests?id=…` (or `{ id }` in the body). */
export async function DELETE(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) {
    try {
      const body = (await request.json()) as { id?: unknown };
      if (typeof body.id === "string") id = body.id;
    } catch {
      // No body — fall through to the validation below.
    }
  }

  if (!id) return jsonError(400, "`id` must be the guest document id.");

  const ref = db.collection("users").doc(auth.user.uid).collection("guests").doc(id);

  try {
    await withFirestore(() => ref.delete());
    return jsonOk({ id, deleted: true });
  } catch (error) {
    return handleRouteError("api/guests:DELETE", error);
  }
}
