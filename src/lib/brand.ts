/**
 * Product identity for the UI (login, sidebar, loading screen, titles).
 *
 * `NEXT_PUBLIC_APP_NAME` lets a deployment rename the product. It is read at
 * build time, so a stale value in `.env.local` or in Vercel's env vars shows up
 * everywhere the name is rendered — including the footer — until it is fixed
 * and the project is rebuilt.
 */
const DEFAULT_BRAND = "Vowora";

const cleaned = (value: string | undefined) => (value ?? "").trim();

export const APP_NAME = cleaned(process.env.NEXT_PUBLIC_APP_NAME) || DEFAULT_BRAND;

/**
 * Footer line under the auth card.
 *
 * Deliberately built from the *default* brand rather than `APP_NAME`: a company
 * or workspace name configured in the environment must never end up in the
 * customer-facing copyright line. Override explicitly with
 * `NEXT_PUBLIC_COPYRIGHT` when you really want different text.
 */
export const FOOTER_NOTE =
  cleaned(process.env.NEXT_PUBLIC_COPYRIGHT) || `Made with love · ${DEFAULT_BRAND}`;
