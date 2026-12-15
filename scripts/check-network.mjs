#!/usr/bin/env node
/**
 * Can this machine actually reach Firebase? Firestore speaks gRPC over 443;
 * a network that blocks it produces `14 UNAVAILABLE … EHOSTUNREACH` and every
 * dashboard request fails, even though the app and the keys are fine.
 *
 *   npm run check:net
 */
import { lookup } from "node:dns/promises";
import { connect } from "node:net";

const HOSTS = [
  { host: "firestore.googleapis.com", why: "Firestore (dashboard data)" },
  { host: "identitytoolkit.googleapis.com", why: "Firebase Auth (sign-in)" },
  { host: "storage.googleapis.com", why: "Firebase Storage (photos)" },
];

const TIMEOUT_MS = 6000;

function probe(host) {
  return new Promise((resolve) => {
    const started = Date.now();
    const socket = connect({ host, port: 443, family: 0 });
    const done = (result) => {
      socket.destroy();
      resolve({ ...result, ms: Date.now() - started });
    };

    socket.setTimeout(TIMEOUT_MS);
    socket.once("connect", () => done({ ok: true }));
    socket.once("timeout", () => done({ ok: false, reason: `timed out after ${TIMEOUT_MS}ms` }));
    socket.once("error", (error) => done({ ok: false, reason: `${error.code ?? ""} ${error.message}`.trim() }));
  });
}

console.log("\nFirebase reachability\n");

let failures = 0;

for (const { host, why } of HOSTS) {
  let address = "—";
  try {
    address = (await lookup(host, { verbatim: true })).address;
  } catch (error) {
    address = `DNS failed (${error.code ?? error.message})`;
  }

  const result = await probe(host);
  if (!result.ok) failures += 1;
  console.log(
    `  ${result.ok ? "✓" : "✗"} ${host.padEnd(34)} ${String(address).padEnd(16)} ${why}` +
      (result.ok ? ` (${result.ms}ms)` : `\n      ${result.reason}`),
  );
}

console.log("");

if (failures === 0) {
  console.log("  ✓ All three endpoints answered. If the app still fails, check");
  console.log("    the Admin credentials (npm run check:firebase).\n");
  process.exit(0);
}

console.log("  ✗ Some endpoints are unreachable from this machine. That is what");
console.log("    '14 UNAVAILABLE … EHOSTUNREACH' means in the app.");
console.log("");
console.log("  Try, in order:");
console.log("    1. Turn off the VPN / proxy, or try a mobile hotspot.");
console.log("    2. Corporate or campus networks block gRPC — force plain HTTPS:");
console.log("         $env:FIRESTORE_PREFER_REST=\"true\"     (PowerShell)");
console.log("         export FIRESTORE_PREFER_REST=true    (bash)");
console.log("       then restart `npm run dev`.");
console.log("    3. Work offline with the emulators:");
console.log("         npm run firebase:emulators");
console.log("         FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099");
console.log("    4. Windows: allow Node.js through the firewall (Private + Public).");
console.log("");
process.exit(1);
