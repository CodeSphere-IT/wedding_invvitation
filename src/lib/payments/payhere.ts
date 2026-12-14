import { createHash } from "node:crypto";

/**
 * PayHere (Sri Lanka) helper — https://support.payhere.lk/api-&-mobile-sdk/checkout-api
 *
 * Firebase has no payment product, so payments are handled by a gateway and the
 * resulting order is stored in Firestore (`payments/{orderId}`). Swapping in
 * another provider (Stripe, WebXPay, …) means replacing this file plus the two
 * routes under `src/app/api/payments`.
 */
const merchantId = process.env.PAYHERE_MERCHANT_ID;
const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;
const mode = process.env.PAYHERE_MODE === "live" ? "live" : "sandbox";

export const isPayHereConfigured = Boolean(merchantId && merchantSecret);

export const payHereCheckoutUrl =
  mode === "live" ? "https://www.payhere.lk/pay/checkout" : "https://sandbox.payhere.lk/pay/checkout";

function md5(value: string) {
  return createHash("md5").update(value).digest("hex").toUpperCase();
}

export type CheckoutInput = {
  orderId: string;
  amount: number;
  currency: "LKR";
  items: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  returnUrl: string;
  cancelUrl: string;
  notifyUrl: string;
};

export type CheckoutFields = Record<string, string>;

/** Builds the hidden form fields for the PayHere checkout redirect. */
export function buildCheckoutFields(input: CheckoutInput): CheckoutFields | null {
  if (!merchantId || !merchantSecret) return null;

  const amount = input.amount.toFixed(2);
  const hash = md5(`${merchantId}${input.orderId}${amount}${input.currency}${md5(merchantSecret)}`);

  return {
    merchant_id: merchantId,
    return_url: input.returnUrl,
    cancel_url: input.cancelUrl,
    notify_url: input.notifyUrl,
    order_id: input.orderId,
    items: input.items,
    currency: input.currency,
    amount,
    first_name: input.firstName,
    last_name: input.lastName,
    email: input.email,
    phone: input.phone,
    address: input.address,
    city: input.city,
    country: input.country,
    hash,
  };
}

/**
 * Verifies the `md5sig` PayHere sends to `notify_url`, so a forged callback
 * cannot mark an order as paid.
 */
export function verifyNotification(payload: Record<string, string>): boolean {
  if (!merchantId || !merchantSecret) return false;

  const {
    merchant_id,
    order_id,
    payhere_amount,
    payhere_currency,
    status_code,
    md5sig,
  } = payload;

  if (!merchant_id || !order_id || !payhere_amount || !payhere_currency || !status_code || !md5sig) {
    return false;
  }

  const expected = md5(
    `${merchant_id}${order_id}${payhere_amount}${payhere_currency}${status_code}${md5(merchantSecret)}`,
  );

  return expected === md5sig.toUpperCase();
}

export function statusFromCode(statusCode: string): "paid" | "failed" | "cancelled" | "pending" {
  switch (statusCode) {
    case "2":
      return "paid";
    case "0":
      return "pending";
    case "-1":
      return "cancelled";
    default:
      return "failed";
  }
}
