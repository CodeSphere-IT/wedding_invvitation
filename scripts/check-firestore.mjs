#!/usr/bin/env node
/**
 * Verifies that the Firestore database actually exists and that the service
 * account in .env.local can read/write it — the two things that cause most
 * "profile won't save" reports.
 *
 *   npm run check:firestore
 *   npm run check:firestore -- path/to/file.env
 */
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import { loadEnvFile } from "./lib/env.mjs";

const file = process.argv[2] ?? ".env.local";
const { env } = loadEnvFile(file);

if (!env) {
  console.log(`\n✗ ${file} not found — run "npm run check:firebase" first.\n`);
  process.exit(1);
}

const projectId = (env.FIREBASE_ADMIN_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "").trim();
const clientEmail = (env.FIREBASE_ADMIN_CLIENT_EMAIL || "").trim();
const privateKey = (env.FIREBASE_ADMIN_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim();

const problems = [];
if (!projectId) problems.push("FIREBASE_ADMIN_PROJECT_ID is empty");
if (!clientEmail) problems.push("FIREBASE_ADMIN_CLIENT_EMAIL is empty");
if (!privateKey.includes("BEGIN PRIVATE KEY")) {
  problems.push("FIREBASE_ADMIN_PRIVATE_KEY is empty or not a PEM key");
}

if (problems.length > 0) {
  console.log("\nCannot test Firestore yet:\n");
  for (const problem of problems) console.log(`  ✗ ${problem}`);
  console.log("\nAdd the service account values (FIREBASE.md → step 3), then retry.\n");
  process.exit(1);
}

/** @type {import("firebase-admin/firestore").Firestore | null} */
let db = null;

function explain(error) {
  const code = error?.code ?? "";
  const message = error?.message ?? String(error);

  if (code === 5 || /NOT_FOUND/i.test(message)) {
    return [
      "The Firestore database does not exist for this project.",
      `Create it: https://console.firebase.google.com/project/${projectId}/firestore`,
      "Choose Standard edition → region asia-south1 (Mumbai) → production mode.",
    ];
  }
  if (code === 7 || /PERMISSION_DENIED/i.test(message)) {
    return [
      "Permission denied — the service account is missing Firestore access,",
      "or Cloud Firestore API is disabled. Check IAM roles (Cloud Datastore User)",
      "and https://console.cloud.google.com/apis/library/firestore.googleapis.com",
    ];
  }
  if (
    code === "app/invalid-credential" ||
    /parse private key|UNAUTHENTICATED|invalid_grant|DECODER/i.test(message)
  ) {
    return [
      "The private key could not be used — it is malformed or was truncated.",
      "Generate a new key (Project settings → Service accounts) and paste it as",
      "one line with the \\n escapes intact.",
    ];
  }
  if (/ENOTFOUND|EAI_AGAIN|ETIMEDOUT/i.test(message)) {
    return ["Network problem reaching Google APIs — check your connection/proxy."];
  }
  return null;
}

console.log(`\nFirestore check — project "${projectId}"\n`);

try {
  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });

  db = getFirestore(app);
  const healthRef = db.collection("_health").doc(`check-${Date.now()}`);

  // 1. Read (also proves the database exists).
  const users = await db.collection("users").limit(1).get();
  console.log(`  ✓ read users collection (${users.size} document(s) so far)`);

  // 2. Write + delete (proves the service account may write; Admin SDK bypasses rules).
  await healthRef.set({ at: new Date().toISOString(), by: "check:firestore" });
  console.log("  ✓ write test document _health/…");

  await healthRef.delete();
  console.log("  ✓ delete test document");

  console.log("\nFirestore is reachable and writable. Sign in on /login to create your users document.\n");
  process.exit(0);
} catch (error) {
  console.log(`  ✗ Firestore request failed: ${error?.message ?? error}\n`);
  const hints = explain(error);
  if (hints) for (const hint of hints) console.log(`  → ${hint}`);
  console.log(
    `\n  Collected errors: https://console.firebase.google.com/project/${projectId}/firestore\n`,
  );
  process.exit(1);
}
