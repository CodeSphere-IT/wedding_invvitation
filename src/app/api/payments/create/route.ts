import { FieldValue } from "firebase-admin/firestore";

import { getAdminDb } from "@/lib/firebase/admin";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";
import { buildCheckoutFields, isPayHereConfigured, payHereCheckoutUrl } from "@/lib/payments/payhere";

function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
  ).replace(/\/$/, "");
}

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");
  if (!isPayHereConfigured) return jsonError(503, "PayHere is not configured on the server.");

  let body: { amount?: unknown; phone?: unknown; purpose?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount < 100 || amount > 500_000) {
    return jsonError(400, "amount must be between 100 and 500000 LKR.");
  }

  const phone = typeof body.phone === "string" ? body.phone.replace(/[^\d+]/g, "") : "";
  if (phone.length < 9 || phone.length > 15) {
    return jsonError(400, "A valid phone number is required.");
  }

  const purpose = (typeof body.purpose === "string" ? body.purpose.trim() : "Wedding gift").slice(0, 60);
  const orderId = `WED-${auth.user.uid.slice(0, 8)}-${Date.now()}`;
  const base = appUrl();

  const [firstName, ...rest] = (auth.user.name ?? "Guest").split(" ");
  const fields = buildCheckoutFields({
    orderId,
    amount,
    currency: "LKR",
    items: purpose,
    firstName: firstName || "Guest",
    lastName: rest.join(" ") || "-",
    email: auth.user.email ?? "guest@example.com",
    phone,
    address: "-",
    city: "Colombo",
    country: "Sri Lanka",
    returnUrl: `${base}/payment/success?order=${orderId}`,
    cancelUrl: `${base}/payment/cancel?order=${orderId}`,
    notifyUrl: `${base}/api/payments/notify`,
  });

  if (!fields) return jsonError(503, "PayHere is not configured on the server.");

  await db.collection("payments").doc(orderId).set({
    orderId,
    uid: auth.user.uid,
    email: auth.user.email ?? "",
    amount,
    currency: "LKR",
    purpose,
    status: "pending",
    provider: "payhere",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return jsonOk({ orderId, checkoutUrl: payHereCheckoutUrl, fields }, 201);
}
