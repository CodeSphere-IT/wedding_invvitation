import { Timestamp } from "firebase-admin/firestore";

import { getAdminDb } from "@/lib/firebase/admin";
import { FirestoreUnavailableError, withFirestore } from "@/lib/firebase/guard";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";
import { analyzeSms, estimateCostLkr } from "@/lib/sms/segments";
import { normalizePhone } from "@/lib/sms/phone";
import { activeProvider, ratePerSegment, sendSms } from "@/lib/sms/providers";

const MAX_MESSAGE_LENGTH = 640;
const HISTORY_LIMIT = 20;

/** Very small in-memory guard: 5 messages per minute per account. */
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 5;
const recentSends = new Map<string, number[]>();

function tooManySends(uid: string): boolean {
  const now = Date.now();
  const stamps = (recentSends.get(uid) ?? []).filter((at) => now - at < RATE_WINDOW_MS);
  if (stamps.length >= RATE_MAX) {
    recentSends.set(uid, stamps);
    return true;
  }
  stamps.push(now);
  recentSends.set(uid, stamps);
  return false;
}

function handleRouteError(scope: string, error: unknown) {
  if (error instanceof FirestoreUnavailableError) {
    console.warn(`[${scope}] ${error.message}`);
    return jsonError(503, error.message);
  }
  console.error(`[${scope}]`, error);
  return jsonError(500, "Unexpected server error. Try again in a moment.");
}

function serialize(id: string, data: FirebaseFirestore.DocumentData) {
  const createdAt = data.createdAt;
  return {
    id,
    to: String(data.to ?? ""),
    message: String(data.message ?? ""),
    provider: String(data.provider ?? "mock"),
    segments: Number(data.segments ?? 0),
    characters: Number(data.characters ?? 0),
    encoding: String(data.encoding ?? "GSM-7"),
    costLkr: Number(data.costLkr ?? 0),
    simulated: Boolean(data.simulated),
    delivered: Boolean(data.delivered),
    error: (data.error as string | null) ?? null,
    createdAt: createdAt instanceof Timestamp ? createdAt.toDate().toISOString() : null,
  };
}

/** Recent messages for the caller, newest first. */
export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  try {
    const snapshot = await withFirestore(() =>
      db
        .collection("users")
        .doc(auth.user.uid)
        .collection("messages")
        .orderBy("createdAt", "desc")
        .limit(HISTORY_LIMIT)
        .get(),
    );

    return jsonOk({
      provider: activeProvider(),
      ratePerSegment: ratePerSegment(),
      messages: snapshot.docs.map((doc) => serialize(doc.id, doc.data())),
    });
  } catch (error) {
    return handleRouteError("api/sms:GET", error);
  }
}

/** Sends one SMS and records it. */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let body: { to?: unknown; message?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  if (typeof body.to !== "string") return jsonError(400, "`to` must be a phone number string.");
  const to = normalizePhone(body.to);
  if (!to) {
    return jsonError(
      400,
      "That phone number does not look right. Use +94 77 123 4567 (or 0771234567).",
    );
  }

  if (typeof body.message !== "string") return jsonError(400, "`message` must be a string.");
  const message = body.message.trim();
  if (message.length < 1) return jsonError(400, "The message is empty.");
  if (message.length > MAX_MESSAGE_LENGTH) {
    return jsonError(400, `Messages are limited to ${MAX_MESSAGE_LENGTH} characters.`);
  }

  if (tooManySends(auth.user.uid)) {
    return jsonError(429, "Slow down — 5 messages per minute is the limit.");
  }

  const analysis = analyzeSms(message);
  const rate = ratePerSegment();
  const costLkr = estimateCostLkr(analysis.segments, rate);

  const result = await sendSms({ to, message });

  const record = {
    to,
    message,
    provider: result.provider,
    segments: analysis.segments,
    characters: analysis.characters,
    encoding: analysis.encoding,
    costLkr,
    ratePerSegment: rate,
    simulated: result.simulated,
    delivered: result.ok,
    providerMessageId: result.id,
    error: result.error ?? null,
    createdAt: Timestamp.now(),
  };

  let ref;
  try {
    ref = await withFirestore(() =>
      db.collection("users").doc(auth.user.uid).collection("messages").add(record),
    );
  } catch (error) {
    return handleRouteError("api/sms:POST", error);
  }

  if (!result.ok) {
    return jsonError(502, result.error ?? "The SMS provider rejected the message.");
  }

  return jsonOk({ message: serialize(ref.id, record) });
}
