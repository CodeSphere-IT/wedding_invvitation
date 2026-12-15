#!/usr/bin/env node
/**
 * Why do image uploads fail with `storage/unknown`?
 *
 * The browser SDK talks to whatever bucket `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
 * names. If that bucket does not exist (Storage never enabled, or the older
 * `<project>.appspot.com` vs the newer `<project>.firebasestorage.app`), the SDK
 * only says "unknown error". This script finds the bucket that really exists and
 * proves the service account can write to it.
 *
 *   npm run check:storage
 *   npm run check:storage -- path/to/file.env
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";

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
const webBucket = (env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "").trim();
const adminBucket = (env.FIREBASE_ADMIN_STORAGE_BUCKET || "").trim();

const problems = [];
if (!projectId) problems.push("FIREBASE_ADMIN_PROJECT_ID is empty");
if (!clientEmail) problems.push("FIREBASE_ADMIN_CLIENT_EMAIL is empty");
if (!privateKey.includes("BEGIN PRIVATE KEY")) {
  problems.push("FIREBASE_ADMIN_PRIVATE_KEY is empty or not a PEM key");
}

if (problems.length > 0) {
  console.log("\nCannot test Storage yet:\n");
  for (const problem of problems) console.log(`  ✗ ${problem}`);
  console.log("\nAdd the service account values (FIREBASE.md → step 3), then retry.\n");
  process.exit(1);
}

const candidates = [
  ...new Set(
    [adminBucket, webBucket, `${projectId}.firebasestorage.app`, `${projectId}.appspot.com`].filter(
      Boolean,
    ),
  ),
];

console.log(`\nStorage check — project "${projectId}"\n`);
console.log(`  browser bucket (NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET): ${webBucket || "(empty)"}`);
console.log(`  candidates: ${candidates.join(", ")}\n`);

let storage;
try {
  const app = getApps().length
    ? getApps()[0]
    : initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  storage = getStorage(app);
} catch (error) {
  console.log(`  ✗ could not initialise the Admin SDK: ${error?.message ?? error}\n`);
  process.exit(1);
}

const existing = [];

for (const name of candidates) {
  try {
    const [exists] = await storage.bucket(name).exists();
    console.log(`  ${exists ? "✓" : "✗"} ${name}${exists ? " exists" : " does not exist"}`);
    if (exists) existing.push(name);
  } catch (error) {
    console.log(`  ✗ ${name} — ${error?.message ?? error}`);
  }
}

if (existing.length === 0) {
  console.log(
    [
      "\nNo bucket exists for this project.",
      `  → Enable Storage (Get started): https://console.firebase.google.com/project/${projectId}/storage`,
      "  → Then run this check again and copy the bucket name into NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET.",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

const bucketName = existing[0];
console.log(`\n  Using bucket: ${bucketName}`);

if (!webBucket) {
  console.log(
    `  ! NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET is empty — the browser SDK cannot upload.` +
      `\n    Set it to: ${bucketName}`,
  );
} else if (!existing.includes(webBucket)) {
  console.log(
    [
      `  ! NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=${webBucket} does not exist.` +
        "\n    This is exactly what makes the browser report `storage/unknown`.",
      `    Set it to: ${bucketName}   (then restart "npm run dev")`,
    ].join("\n"),
  );
} else {
  console.log("  ✓ the browser bucket name is correct");
}

const bucket = storage.bucket(bucketName);
const objectPath = `_health/storage-check-${Date.now()}.txt`;

try {
  await bucket.file(objectPath).save(Buffer.from("vowora storage check\n"), {
    resumable: false,
    contentType: "text/plain",
  });
  console.log("  ✓ uploaded a test object (service account can write)");

  const [contents] = await bucket.file(objectPath).download();
  console.log(`  ✓ downloaded it back (${contents.length} bytes)`);

  await bucket.file(objectPath).delete();
  console.log("  ✓ deleted the test object");

  console.log(
    [
      "",
      "Storage is reachable and writable.",
      "Uploads in the app go through /api/upload (Admin SDK), so they no longer depend",
      "on Storage rules or browser CORS — but the bucket name above must be the one in",
      `${file}, and "npm run deploy:rules" is still needed for the folder layout.`,
      "",
    ].join("\n"),
  );
  process.exit(0);
} catch (error) {
  const message = error?.message ?? String(error);
  console.log(`\n  ✗ Storage write test failed: ${message}\n`);

  if (/403|permission|denied|forbidden/i.test(message)) {
    console.log("  → Give the service account the `Storage Admin` role:");
    console.log(
      `    https://console.cloud.google.com/iam-admin/iam?project=${projectId}\n`,
    );
  } else if (/404|not found|does not exist/i.test(message)) {
    console.log("  → The bucket exists but the object API is refusing — check that the");
    console.log("    Cloud Storage API is enabled for the project:\n");
    console.log("    https://console.cloud.google.com/apis/library/storage-component.googleapis.com\n");
  } else if (/ENOTFOUND|ETIMEDOUT|EAI_AGAIN|socket/i.test(message)) {
    console.log("  → Network problem reaching Google APIs — check the connection/proxy.\n");
  }

  process.exit(1);
}
