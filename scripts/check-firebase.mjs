#!/usr/bin/env node
/**
 * Checks whether the app has everything it needs to talk to Firebase.
 *
 *   npm run check:firebase        # reads .env.local
 *   npm run check:firebase -- path/to/file.env
 *
 * Exits with code 1 when something required is missing so it can gate CI.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const file = process.argv[2] ?? ".env.local";
const path = resolve(process.cwd(), file);

if (!existsSync(path)) {
  console.log(`\n✗ ${file} not found.\n`);
  console.log("  Create it from the template:  cp .env.example .env.local\n");
  process.exit(1);
}

/** Minimal .env parser (handles quotes, # comments and quoted multi-line values). */
function parseEnv(source) {
  const out = {};
  const lines = source.split(/\r?\n/);
  let pendingKey = null;
  let pendingValue = "";

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (pendingKey) {
      pendingValue += `\n${line}`;
      if (/"\s*$/.test(line)) {
        out[pendingKey] = pendingValue.replace(/\s*"$/, "");
        pendingKey = null;
        pendingValue = "";
      }
      continue;
    }

    if (!line || line.trimStart().startsWith("#")) continue;

    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;

    const [, key, rawValue] = match;
    let value = rawValue;

    if (value.startsWith('"') && !/"\s*$/.test(value.slice(1))) {
      pendingKey = key;
      pendingValue = value.slice(1);
      continue;
    }

    value = value.replace(/^"/, "").replace(/"$/, "").replace(/^'/, "").replace(/'$/, "");
    out[key] = value;
  }

  return out;
}

const env = parseEnv(readFileSync(path, "utf8"));
const results = [];

function check(name, { required = true, test, hint } = {}) {
  const value = env[name];
  const present = typeof value === "string" && value.trim().length > 0;

  if (!present) {
    results.push({ name, ok: !required, status: required ? "missing" : "optional-empty", hint });
    return;
  }

  if (test && !test(value)) {
    results.push({ name, ok: false, status: "invalid", hint });
    return;
  }

  results.push({ name, ok: true, status: "ok" });
}

const looksPlaceholder = (value) => /your-project|xxxxx|\.\.\./i.test(value);

// ── Browser config (public) ────────────────────────────────────────────────
check("NEXT_PUBLIC_FIREBASE_API_KEY", {
  test: (v) => v.startsWith("AIza"),
  hint: "Firebase console → Project settings → General → Your apps → Web app → SDK setup",
});
check("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", {
  test: (v) => v.includes(".firebaseapp.com") && !looksPlaceholder(v),
  hint: "usually <project-id>.firebaseapp.com",
});
check("NEXT_PUBLIC_FIREBASE_PROJECT_ID", {
  test: (v) => !looksPlaceholder(v),
  hint: "your Firebase project id, e.g. wedding-app-1a2b3",
});
check("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", {
  test: (v) => v.includes(".") && !looksPlaceholder(v),
  hint: "usually <project-id>.firebasestorage.app (older projects: .appspot.com)",
});
check("NEXT_PUBLIC_FIREBASE_APP_ID", {
  test: (v) => /^1:\d+:web:/.test(v.trim()),
  hint: "starts with 1:<sender-id>:web:",
});
check("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", { required: false });

// ── Server config (Admin SDK, secrets) ─────────────────────────────────────
check("FIREBASE_ADMIN_PROJECT_ID", {
  test: (v) => !looksPlaceholder(v),
  hint: "must match NEXT_PUBLIC_FIREBASE_PROJECT_ID",
});
check("FIREBASE_ADMIN_CLIENT_EMAIL", {
  test: (v) => v.includes("@") && v.includes(".iam.gserviceaccount.com"),
  hint: "firebase-adminsdk-xxxxx@<project>.iam.gserviceaccount.com",
});
check("FIREBASE_ADMIN_PRIVATE_KEY", {
  test: (v) => v.includes("BEGIN PRIVATE KEY") && v.includes("\\n"),
  hint: "paste the JSON value as one line, keeping the \\n escapes",
});

// ── Cross-checks ───────────────────────────────────────────────────────────
const warnings = [];
const browserProject = (env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "").trim();
const adminProject = (env.FIREBASE_ADMIN_PROJECT_ID ?? "").trim();
if (browserProject && adminProject && browserProject !== adminProject) {
  warnings.push(
    `NEXT_PUBLIC_FIREBASE_PROJECT_ID (${browserProject}) and FIREBASE_ADMIN_PROJECT_ID (${adminProject}) differ — server writes will fail.`,
  );
}

// ── Report ─────────────────────────────────────────────────────────────────
const label = {
  ok: "✓",
  missing: "✗",
  invalid: "!",
  "optional-empty": "·",
};

console.log(`\nFirebase configuration check — ${file}\n`);
for (const result of results) {
  console.log(`  ${label[result.status]} ${result.name}`);
  if (!result.ok && result.hint) console.log(`      ${result.hint}`);
}

const problems = results.filter((r) => !r.ok);
const projectIdOk = results.find((r) => r.name === "NEXT_PUBLIC_FIREBASE_PROJECT_ID")?.ok;

if (warnings.length > 0) {
  console.log("");
  for (const warning of warnings) console.log(`  ⚠ ${warning}`);
}
console.log("");
if (problems.length === 0) {
  console.log("All required values look good. Restart `npm run dev` and sign in.\n");
  console.log("Remaining one-time setup in the Firebase console:");
  console.log("  • Authentication → Sign-in method → enable Google + Email/Password");
  console.log(`  • Authentication → Settings → Authorized domains → add localhost and your domain`);
  console.log("  • Firestore Database + Storage → create them");
  console.log("  • npm run deploy:rules   (firestore.rules + storage.rules)\n");
} else {
  console.log(`${problems.length} value(s) need attention.\n`);
  console.log("Full walkthrough: FIREBASE.md\n");
}

if (projectIdOk && problems.length > 0) {
  console.log(`Tip: https://console.firebase.google.com/project/${browserProject}/settings/general\n`);
}

process.exit(problems.length === 0 ? 0 : 1);
