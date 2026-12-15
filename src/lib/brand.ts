/**
 * Product identity — the single source of the name shown across the app:
 * the loading screen, the auth heading and logo, the dashboard sidebar, the
 * browser tab title and the footer.
 *
 * The name is a **constant on purpose**. It used to come from
 * `NEXT_PUBLIC_APP_NAME`, but an environment value that had nothing to do with
 * the product (a company/workspace name left in `.env.local` or in Vercel's
 * variables) then appeared in the heading, the logo badge, the tab title and
 * the copyright line, and `NEXT_PUBLIC_*` is inlined at build time so it
 * survived until the next rebuild. Hard-coding it makes the branding
 * impossible to break from the environment.
 */
export const APP_NAME = "Vowora";

/** Line under the auth card. */
export const FOOTER_NOTE = "© CodeSphere-IT. All rights reserved";
