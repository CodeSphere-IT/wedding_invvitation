#!/usr/bin/env node
/**
 * Shows which SMS provider the server will use and whether its credentials
 * are present. Secrets are never printed — only whether each key is set.
 *
 *   npm run check:sms
 */
import { loadEnvFile } from "./lib/env.mjs";

const { env } = loadEnvFile(".env.local");
const read = (key) => (env?.[key] ?? "").trim();

const provider = (read("SMS_PROVIDER") || "mock").toLowerCase();
const rate = Number(read("SMS_RATE_LKR")) || 0.75;

const REQUIRED = {
  mock: [],
  notify: ["NOTIFY_USER_ID", "NOTIFY_API_KEY"],
  textlk: ["TEXTLK_API_TOKEN", "SMS_SENDER_ID"],
  twilio: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM"],
};

console.log("\nSMS check — .env.local\n");
console.log(`  SMS_PROVIDER          ${provider}`);
console.log(`  SMS_SENDER_ID         ${read("SMS_SENDER_ID") || "(unset)"}`);
console.log(`  SMS_RATE_LKR          ${rate.toFixed(2)} per segment`);

if (!(provider in REQUIRED)) {
  console.log(`\n  ✗ Unknown provider "${provider}". Use: ${Object.keys(REQUIRED).join(", ")}\n`);
  process.exit(1);
}

if (provider === "mock") {
  console.log("\n  ✓ Mock mode — messages are logged on the server, nothing is delivered,");
  console.log("    and the composer shows the cost that a real provider would charge.\n");
  process.exit(0);
}

const missing = REQUIRED[provider].filter((key) => !read(key));
for (const key of REQUIRED[provider]) {
  console.log(`  ${missing.includes(key) ? "✗" : "✓"} ${key}`);
}

if (missing.length > 0) {
  console.log(`\n  ✗ ${provider} needs: ${missing.join(", ")}\n`);
  process.exit(1);
}

console.log(`\n  ✓ ${provider} looks ready. The first real message will cost money.\n`);
