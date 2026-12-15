#!/usr/bin/env node
/**
 * Prints the brand values the app will actually render, and warns when
 * NEXT_PUBLIC_APP_NAME has been overridden with something that is not the
 * product name (a company or workspace name, for example).
 *
 *   npm run check:brand
 */
import { loadEnvFile } from "./lib/env.mjs";

const DEFAULT_BRAND = "Vowora";
const raw = (loadEnvFile(".env.local").env?.NEXT_PUBLIC_APP_NAME ?? "").trim();
const name = raw || DEFAULT_BRAND;
const copyright = (loadEnvFile(".env.local").env?.NEXT_PUBLIC_COPYRIGHT ?? "").trim();

console.log("\nBrand check — .env.local\n");
console.log(`  NEXT_PUBLIC_APP_NAME      ${raw ? raw : "(unset)"}`);
console.log(`  → screens / tab title     ${name}`);
console.log(`  → page title              ${name} — Wedding planning`);
console.log(`  → footer                  ${copyright || `Made with love · ${DEFAULT_BRAND}`}`);

if (raw && raw !== DEFAULT_BRAND) {
  console.log(
    [
      "",
      `  ⚠  NEXT_PUBLIC_APP_NAME is "${raw}", not "${DEFAULT_BRAND}".`,
      "     That value is rendered in the heading, the logo badge, the tab title",
      "     and (on older builds) the copyright line.",
      "",
      "     Fix it in .env.local and in Vercel → Settings → Environment Variables,",
      "     then restart `npm run dev` / redeploy:",
      "",
      "       NEXT_PUBLIC_APP_NAME=Vowora",
      "",
    ].join("\n"),
  );
} else {
  console.log("\n  ✓ The product name is in place.\n");
}
