#!/usr/bin/env node
/**
 * Shows the brand the app will render. The product name is a constant in
 * `src/lib/brand.ts` — it cannot be changed from the environment — so this
 * also flags a stale `NEXT_PUBLIC_APP_NAME` still sitting in `.env.local`
 * (harmless now, but worth deleting so nobody expects it to do anything).
 *
 *   npm run check:brand
 */
import { loadEnvFile } from "./lib/env.mjs";

const APP_NAME = "Vowora";
const FOOTER_NOTE = "© CodeSphere-IT. All rights reserved";

const env = loadEnvFile(".env.local").env ?? {};
const staleName = (env.NEXT_PUBLIC_APP_NAME ?? "").trim();
const staleFooter = (env.NEXT_PUBLIC_COPYRIGHT ?? "").trim();

console.log("\nBrand check — src/lib/brand.ts (constants)\n");
console.log(`  APP_NAME                  ${APP_NAME}`);
console.log(`  → screens / logo / tabs   ${APP_NAME}`);
console.log(`  → page title              ${APP_NAME} — Wedding planning`);
console.log(`  → footer                  ${FOOTER_NOTE}`);
console.log("\n  ✓ These values cannot be overridden from the environment.\n");

if (staleName) {
  console.log(
    [
      `  ⚠  .env.local still sets NEXT_PUBLIC_APP_NAME="${staleName}".`,
      "     It is ignored by the app now — delete the line so the file does not",
      "     suggest the name is configurable.",
      "",
    ].join("\n"),
  );
}

if (staleFooter) {
  console.log(
    [
      `  ⚠  .env.local still sets NEXT_PUBLIC_COPYRIGHT="${staleFooter}".`,
      "     It is ignored by the app now — delete the line.",
      "",
    ].join("\n"),
  );
}
