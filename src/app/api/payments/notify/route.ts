import { FieldValue } from "firebase-admin/firestore";

import { getAdminDb } from "@/lib/firebase/admin";
import { statusFromCode, verifyNotification } from "@/lib/payments/payhere";

/**
 * PayHere server-to-server callback. Must reply 200 (plain text) quickly or
 * PayHere retries the notification.
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const payload: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    payload[key] = typeof value === "string" ? value : "";
  }

  if (!verifyNotification(payload)) {
    return new Response("invalid signature", { status: 400 });
  }

  const db = getAdminDb();
  if (!db) return new Response("server not configured", { status: 503 });

  const orderId = payload.order_id;
  const status = statusFromCode(payload.status_code);
  const ref = db.collection("payments").doc(orderId);
  const existing = await ref.get();

  if (!existing.exists) {
    return new Response("unknown order", { status: 404 });
  }

  await ref.set(
    {
      status,
      providerPaymentId: payload.payment_id ?? null,
      amount: Number(payload.payhere_amount) || existing.get("amount"),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  return new Response("ok", { status: 200 });
}
