/**
 * SMS delivery, provider-agnostic.
 *
 * `SMS_PROVIDER` picks the gateway; the default `mock` never sends anything —
 * it logs the message on the server and marks the result as simulated, so the
 * whole flow (composer → API → history) can be tested for free. Real gateways
 * are wired to plain `fetch`, no SDK:
 *
 *   notify  Notify.lk   GET  https://app.notify.lk/api/v1/send
 *                       NOTIFY_USER_ID, NOTIFY_API_KEY, SMS_SENDER_ID
 *   textlk  Text.lk     POST https://app.text.lk/api/v3/sms/send
 *                       TEXTLK_API_TOKEN, SMS_SENDER_ID
 *   twilio  Twilio      POST https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json
 *                       TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
 */
import { toGatewayNumber } from "./phone";

export const PROVIDERS = ["mock", "notify", "textlk", "twilio"] as const;

export type SmsProvider = (typeof PROVIDERS)[number];

export type SendResult = {
  ok: boolean;
  provider: SmsProvider;
  /** Provider-side message id, when it gives us one. */
  id: string | null;
  /** True when nothing left the building (mock mode). */
  simulated: boolean;
  error?: string;
};

export function activeProvider(): SmsProvider {
  const raw = (process.env.SMS_PROVIDER ?? "mock").trim().toLowerCase();
  return (PROVIDERS as readonly string[]).includes(raw) ? (raw as SmsProvider) : "mock";
}

/** Sender ID / from-number, whichever the gateway calls it. */
export function senderId(): string {
  return (process.env.SMS_SENDER_ID ?? "").trim();
}

/** Default per-segment price used for estimates when the provider is silent. */
export const DEFAULT_RATE_LKR = 0.75;

export function ratePerSegment(): number {
  const parsed = Number(process.env.SMS_RATE_LKR);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_RATE_LKR;
}

export async function sendSms({
  to,
  message,
}: {
  to: string;
  message: string;
}): Promise<SendResult> {
  const provider = activeProvider();

  try {
    switch (provider) {
      case "notify":
        return await sendViaNotify(to, message);
      case "textlk":
        return await sendViaTextlk(to, message);
      case "twilio":
        return await sendViaTwilio(to, message);
      default:
        console.info(
          `[sms:mock] ${to} · ${message.length} chars\n${message}\n` +
            "  (SMS_PROVIDER=mock — nothing was delivered. Set a real provider to send.)",
        );
        return { ok: true, provider, id: `mock-${Date.now()}`, simulated: true };
    }
  } catch (error) {
    return {
      ok: false,
      provider,
      id: null,
      simulated: provider === "mock",
      error: error instanceof Error ? error.message : "The SMS provider failed.",
    };
  }
}

async function sendViaNotify(to: string, message: string): Promise<SendResult> {
  const userId = process.env.NOTIFY_USER_ID;
  const apiKey = process.env.NOTIFY_API_KEY;
  const sender = senderId();

  if (!userId || !apiKey) {
    return missing("mock", "NOTIFY_USER_ID / NOTIFY_API_KEY");
  }

  const url = new URL("https://app.notify.lk/api/v1/send");
  url.searchParams.set("user_id", userId);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("sender_id", sender || "NotifyDEMO");
  url.searchParams.set("to", toGatewayNumber(to));
  url.searchParams.set("message", message);

  const response = await fetch(url, { method: "GET", cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as
    | { status?: string; data?: { uid?: string } }
    | null;

  if (!response.ok || payload?.status !== "success") {
    throw new Error(`Notify.lk rejected the message (HTTP ${response.status}).`);
  }

  return { ok: true, provider: "notify", id: payload?.data?.uid ?? null, simulated: false };
}

async function sendViaTextlk(to: string, message: string): Promise<SendResult> {
  const token = process.env.TEXTLK_API_TOKEN;
  const sender = senderId();
  if (!token || !sender) return missing("textlk", "TEXTLK_API_TOKEN / SMS_SENDER_ID");

  const response = await fetch("https://app.text.lk/api/v3/sms/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      recipient: toGatewayNumber(to),
      sender_id: sender,
      type: "plain",
      message,
    }),
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => null)) as
    | { status?: string; data?: { uid?: string } }
    | null;

  if (!response.ok || payload?.status !== "success") {
    throw new Error(`Text.lk rejected the message (HTTP ${response.status}).`);
  }

  return { ok: true, provider: "textlk", id: payload?.data?.uid ?? null, simulated: false };
}

async function sendViaTwilio(to: string, message: string): Promise<SendResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  if (!sid || !token || !from) return missing("twilio", "TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM");

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: from, Body: message }),
      cache: "no-store",
    },
  );

  const payload = (await response.json().catch(() => null)) as { sid?: string } | null;

  if (!response.ok) {
    throw new Error(`Twilio rejected the message (HTTP ${response.status}).`);
  }

  return { ok: true, provider: "twilio", id: payload?.sid ?? null, simulated: false };
}

function missing(provider: SmsProvider, keys: string): SendResult {
  return {
    ok: false,
    provider,
    id: null,
    simulated: false,
    error: `SMS_PROVIDER is "${provider}" but ${keys} is not set. Add it to the environment, or use SMS_PROVIDER=mock.`,
  };
}
