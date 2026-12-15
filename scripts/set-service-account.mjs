#!/usr/bin/env node
/**
 * Writes the Firebase Admin credentials from a downloaded service-account JSON
 * straight into .env.local — no copy/pasting a private key by hand (which is
 * where Windows/PowerShell quoting usually breaks it).
 *
 *   1. Firebase console → Project settings → Service accounts →
 *      "Generate new private key" → e.g. wedding-2130c-firebase-adminsdk-fbsvc-xxxx.json
 *   2. npm run setup:service-account -- "C:\Users\you\Downloads\that-file.json"
 *
 *   node scripts/set-service-account.mjs <json> [--env .env.local] [--dry-run]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { loadEnvFile } from "./lib/env.mjs";

const args = process.argv.slice(2);
const flags = args.filter((arg) => arg.startsWith("--"));
const positional = args.filter((arg) => !arg.startsWith("--"));
const jsonPath = positional[0];
const envFileIndex = args.indexOf("--env");
const envFile = envFileIndex >= 0 ? args[envFileIndex + 1] : ".env.local";
const dryRun = flags.includes("--dry-run");

if (!jsonPath) {
  console.error(`
Usage: npm run setup:service-account -- "<path to service-account.json>"

  Get the file from Firebase console → Project settings → Service accounts →
  Generate new private key. Put the path in quotes (Windows paths contain \\ ).
`);
  process.exit(1);
}

const resolvedJson = resolve(process.cwd(), jsonPath);
if (!existsSync(resolvedJson)) {
  console.error(`\n✗ File not found: ${resolvedJson}`);
  console.error('  Tip: drag the file into the terminal, or wrap the path in quotes.\n');
  process.exit(1);
}

let serviceAccount;
try {
  serviceAccount = JSON.parse(readFileSync(resolvedJson, "utf8"));
} catch (error) {
  console.error(`\n✗ Not valid JSON: ${error.message}`);
  console.error("  Make sure you picked the .json key file, not a .txt/.env file.\n");
  process.exit(1);
}

const projectId = serviceAccount.project_id;
const clientEmail = serviceAccount.client_email;
const privateKey = serviceAccount.private_key;

const missing = [
  ["project_id", projectId],
  ["client_email", clientEmail],
  ["private_key", privateKey],
].filter(([, value]) => typeof value !== "string" || value.trim() === "");

if (missing.length > 0) {
  console.error(`\n✗ ${resolvedJson} is missing: ${missing.map(([key]) => key).join(", ")}`);
  console.error("  Are you sure this is a Firebase service-account key?");
  console.error('  It should start with { "type": "service_account", ... }\n');
  process.exit(1);
}

if (serviceAccount.type !== "service_account") {
  console.warn(`\n⚠ "type" is "${serviceAccount.type}", expected "service_account" — continuing anyway.`);
}

const envPath = resolve(process.cwd(), envFile);
if (!existsSync(envPath)) {
  console.error(`\n✗ ${envFile} does not exist. Create it first:  cp .env.example .env.local\n`);
  process.exit(1);
}

// Store the key on a single line with literal \n escapes, which both Next.js
// and the app's admin bootstrap understand.
const keyOnOneLine = privateKey.replace(/\r\n/g, "\n").replace(/\n/g, "\\n");

const updates = {
  FIREBASE_ADMIN_PROJECT_ID: projectId,
  FIREBASE_ADMIN_CLIENT_EMAIL: clientEmail,
  FIREBASE_ADMIN_PRIVATE_KEY: `"${keyOnOneLine}"`,
};

let source = readFileSync(envPath, "utf8");
if (!source.endsWith("\n")) source += "\n";

const applied = [];
for (const [key, value] of Object.entries(updates)) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");

  if (pattern.test(source)) {
    source = source.replace(pattern, line);
    applied.push(`${key} (replaced)`);
  } else {
    source += `${line}\n`;
    applied.push(`${key} (added)`);
  }
}

// Keep the file readable if the key line was the only thing in it.
source = source.replace(/\n{3,}/g, "\n\n");

if (dryRun) {
  console.log(`\nDry run — ${envFile} would be updated:\n`);
  for (const entry of applied) console.log(`  · ${entry}`);
  console.log(`\n  FIREBASE_ADMIN_PROJECT_ID=${projectId}`);
  console.log(`  FIREBASE_ADMIN_CLIENT_EMAIL=${clientEmail}`);
  console.log(`  FIREBASE_ADMIN_PRIVATE_KEY=<${keyOnOneLine.length} chars, one line>\n`);
  process.exit(0);
}

writeFileSync(envPath, source, "utf8");

const { env } = loadEnvFile(envFile);
const keyLength = (env?.FIREBASE_ADMIN_PRIVATE_KEY ?? "").length;

console.log(`\n✓ Service account written to ${envFile}\n`);
for (const entry of applied) console.log(`  · ${entry}`);
console.log(`\n  project:      ${projectId}`);
console.log(`  client email: ${clientEmail}`);
console.log(`  private key:  ${keyLength} characters, single line\n`);

console.log("Next:");
console.log("  npm run check:firebase     # all nine should be ✓");
console.log("  npm run check:firestore    # proves the database exists and is writable");
console.log("  npm run dev\n");
