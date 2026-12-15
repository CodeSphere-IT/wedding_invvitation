/**
 * Shared Tailwind class strings for the Vowora look.
 *
 * Everything here is built from the palette tokens in `globals.css`
 * (ivory / blush / champagne / petal / gold / ink / sage), so a theme change
 * happens in one place instead of across a dozen components.
 */

/** Card surface: white paper on the ivory canvas. */
export const card =
  "rounded-2xl border border-ink-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(47,42,38,0.04)]";

/** Sub-card surface used inside a card (stat tiles, quick actions). */
export const tile = "rounded-xl border border-ink-200/80 bg-white p-5";

/** Form label. */
export const label = "block text-sm font-medium text-ink-700";

/** Text / email / password inputs. */
export const field =
  "mt-1.5 w-full rounded-lg border border-ink-200 bg-ivory-50 px-3 py-2.5 text-sm text-ink-900 outline-none transition placeholder:text-ink-300 focus:border-gold-500 focus:bg-white focus:ring-2 focus:ring-gold-300/50";

/** Read-only input (e.g. the email field on the profile page). */
export const fieldReadOnly =
  "mt-1.5 w-full cursor-not-allowed rounded-lg border border-ink-200 bg-ivory-200 px-3 py-2.5 text-sm text-ink-500";

/** Primary action — deep rose, AA contrast with white text. */
export const primaryButton =
  "inline-flex w-full items-center justify-center rounded-lg bg-petal-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-petal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-petal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-60";

/** Secondary action — gold hairline on paper. */
export const secondaryButton =
  "inline-flex items-center justify-center rounded-lg border border-gold-500/70 bg-white px-3 py-2 text-sm font-medium text-ink-900 transition hover:border-gold-500 hover:bg-champagne-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-60";

/** Destructive action. */
export const dangerButton =
  "inline-flex items-center justify-center rounded-lg bg-petal-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-petal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-petal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-40";

/** Inline text link. */
export const link = "font-medium text-petal-600 underline-offset-2 transition hover:text-petal-700 hover:underline";

/** Small muted paragraph. */
export const muted = "text-sm text-ink-500";

/** Eyebrow above a heading. */
export const eyebrow = "text-xs font-medium uppercase tracking-[0.18em] text-gold-700";

/** Section heading inside a card. */
export const sectionTitle = "text-sm font-semibold text-ink-900";

/** Page heading. */
export const pageTitle = "text-xl font-semibold tracking-tight text-ink-900";

/** Notice banners. */
export const notice = {
  success: "rounded-lg bg-sage-50 p-3 text-sm text-sage-700",
  error: "rounded-lg bg-petal-100 p-3 text-sm text-petal-700",
  warning: "rounded-lg bg-champagne-100 p-3 text-sm text-gold-800",
} as const;

/** Pill / badge. */
export const badge = {
  success: "rounded-full bg-sage-50 px-2.5 py-1 text-xs font-medium text-sage-700",
  warning: "rounded-full bg-champagne-100 px-2.5 py-1 text-xs font-medium text-gold-800 ring-1 ring-gold-500/40",
} as const;
