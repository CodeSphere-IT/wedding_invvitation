#!/usr/bin/env node
/**
 * Pushes the variables from a local .env file into the Vercel project, so you
 * don't have to paste them one by one in the dashboard.
 *
 *   npm run env:push                        # .env.local -> production
 *   npm run env:push -- .env.local preview  # another file / environment
 *   npm run env:push -- .env.local all --dry-run   # show what would happen
 *
 * Environments: production | preview | development | all
 * Requires the Vercel CLI to be logged in (`npx vercel login`) or VERCEL_TOKEN set.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

import { loadEnvFile } from "./lib/env.mjs";

const args = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const flags = process.argv.slice(2).filter((arg) => arg.startsWith("--"));
const file = args[0] ?? ".env.local";
const target = args[1] ?? "production";
const dryRun = flags.includes("--dry-run");
const force = !flags.includes("--no-overwrite");

// Windows: `npx` is a .cmd shim — spawn() can't exec it without a shell
// (ENOENT / EINVAL), so use npx.cmd + shell there.
const isWindows = process.platform === "win32";
const NPX = isWindows ? "npx.cmd" : "npx";
const NPX_SHELL = isWindows;

const ENVIRONMENTS = ["production", "preview", "development"];
const environments = target === "all" ? ENVIRONMENTS : [target];

if (!environments.every((env) => ENVIRONMENTS.includes(env))) {
  console.error(`Unknown environment "${target}". Use: ${ENVIRONMENTS.join(", ")}, all`);
  process.exit(1);
}

const { env } = loadEnvFile(file);
if (!env) {
  console.error(`\n✗ ${file} not found. Copy the template first: cp .env.example .env.local\n`);
  process.exit(1);
}

// `vercel link` / `vercel env pull` inject VERCEL_* values (e.g. the rotating
// VERCEL_OIDC_TOKEN) into .env.local — they must never be pushed back.
const isVercelManaged = (key) => key === "VERCEL" || key.startsWith("VERCEL_");
const skipped = Object.keys(env).filter(isVercelManaged);

const entries = Object.entries(env)
  .map(([key, value]) => [key, (value ?? "").trim()])
  .filter(([key, value]) => value.length > 0 && !key.startsWith("#") && !isVercelManaged(key))
  .sort(([a], [b]) => a.localeCompare(b));

if (entries.length === 0) {
  console.error(`\n✗ ${file} has no values to push.\n`);
  process.exit(1);
}

// ── Preflight ─────────────────────────────────────────────────────────────
// `.vercel/` is git-ignored, so the link survives only as long as the folder
// does (a `git clean -xdf`, a fresh clone, or CI has no link at all). The CLI
// also accepts VERCEL_ORG_ID + VERCEL_PROJECT_ID, which is how CI links itself.
const hasLinkFile = existsSync(".vercel/project.json");
const hasEnvIds = Boolean(process.env.VERCEL_ORG_ID && process.env.VERCEL_PROJECT_ID);

if (!hasLinkFile && hasEnvIds) {
  console.log("\n  · no .vercel/project.json — using VERCEL_ORG_ID / VERCEL_PROJECT_ID from the environment\n");
}

if (!hasLinkFile && !hasEnvIds) {
  console.error(
    [
      "",
      "✗ This folder is not linked to a Vercel project (no .vercel/project.json).",
      "",
      "  Run these two commands first:",
      "    npx vercel login",
      "    npx vercel link --yes   # links to the project matching this git repo",
      "",
      "  Or set the IDs instead (same as CI):",
      '    $env:VERCEL_ORG_ID="team_…"; $env:VERCEL_PROJECT_ID="prj_…"   # PowerShell',
      "    export VERCEL_ORG_ID=team_… VERCEL_PROJECT_ID=prj_…          # bash",
      "",
      "  Note: .vercel/ is git-ignored, so re-linking after a fresh clone is normal.",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

if (!dryRun) {
  const whoami = spawnSync(NPX, ["--yes", "vercel@latest", "whoami"], {
    encoding: "utf8",
    timeout: 120_000,
    shell: NPX_SHELL,
  });

  if (whoami.error) {
    console.error(
      [
        "",
        `✗ Could not run the Vercel CLI: ${whoami.error.message}`,
        "",
        "  Check that Node.js is installed correctly (npx must be on PATH),",
        "  or install the CLI globally:  npm i -g vercel",
        "",
      ].join("\n"),
    );
    process.exit(1);
  }

  if (whoami.status !== 0) {
    console.error(
      [
        "",
        "✗ Not logged in to Vercel.",
        "",
        "  Run:  npx vercel login",
        "  Or:   $env:VERCEL_TOKEN=\"your-token\"   (PowerShell) / export VERCEL_TOKEN=… (bash)",
        "",
      ].join("\n"),
    );
    process.exit(1);
  }

  console.log(`  Vercel account: ${whoami.stdout.trim()}\n`);
}

const secrets = entries.filter(([key]) => !key.startsWith("NEXT_PUBLIC_"));

console.log(`\nPushing ${entries.length} variable(s) from ${file} → ${environments.join(", ")}${dryRun ? "  (dry run)" : ""}\n`);
if (skipped.length > 0) {
  console.log(`  ⏭  skipped Vercel-managed keys: ${skipped.join(", ")}\n`);
}

if (secrets.length > 0) {
  console.log(`  🔒 server-only (never echoed): ${secrets.map(([key]) => key).join(", ")}\n`);
}

function addVariable(name, value, environment) {
  return new Promise((resolve) => {
    const child = spawn(
      NPX,
      ["--yes", "vercel@latest", "env", "add", name, environment, ...(force ? ["--force"] : [])],
      { stdio: ["pipe", "pipe", "pipe"], shell: NPX_SHELL },
    );

    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      output += chunk.toString();
    });

    // Without this the process crashes with an unhandled 'error' event
    // (e.g. "spawn npx ENOENT") halfway through the run.
    child.on("error", (error) => resolve({ ok: false, output: error.message }));

    child.on("close", (code) => resolve({ ok: code === 0, output: output.trim() }));

    child.stdin.on("error", () => {
      /* the child may exit before reading stdin — the close handler reports it */
    });
    child.stdin.end(`${value}\n`);
  });
}

const failedWrites = [];

for (const [name, value] of entries) {
  const masked = name.startsWith("NEXT_PUBLIC_") ? value : "••••••";

  for (const environment of environments) {
    if (dryRun) {
      console.log(`  · ${name} [${environment}] = ${masked}`);
      continue;
    }

    process.stdout.write(`  → ${name} [${environment}] … `);
    const result = await addVariable(name, value, environment);

    if (result.ok) {
      console.log("added");
    } else {
      failedWrites.push(`${name} [${environment}]`);
      const reason = result.output.split("\n").filter(Boolean).slice(-1)[0] ?? "failed";
      console.log(`failed — ${reason}`);
    }
  }
}

if (dryRun) {
  console.log("\nDry run only. Re-run without --dry-run to push.\n");
  process.exit(0);
}

if (failedWrites.length > 0) {
  console.log(`\n${failedWrites.length} write(s) failed:`);
  for (const name of failedWrites) console.log(`  ✗ ${name}`);
  console.log("\nRe-run the same command — existing values are overwritten, so it is safe.\n");
  process.exit(1);
}

console.log(`
Done. Redeploy so the new values are picked up:

  Production:  npx vercel --prod          (or push to your production branch)
  Preview:     push a commit to an open PR

Reminder: NEXT_PUBLIC_* values are baked in at build time — a redeploy is
required, editing the variable alone changes nothing in an existing deployment.
`);
