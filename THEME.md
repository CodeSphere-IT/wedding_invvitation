# Vowora theme

One warm, wedding-toned palette — the same colours as a sandalwood-and-rose
invitation — used by **every** screen: the loading screen, login, register,
password reset, the dashboard, profile and settings.

All tokens live in [`src/app/globals.css`](src/app/globals.css) under `@theme`,
so Tailwind generates utilities from them (`bg-ivory-100`, `text-ink-900`,
`border-gold-500`, …). **No component hardcodes a hex value**; if you want to
re-skin the app, edit the token block.

Components import the repeated class strings from
[`src/lib/ui.ts`](src/lib/ui.ts) (`card`, `field`, `primaryButton`, `notice`, …).

## Palette

| Token | Hex | Name | Used for |
|---|---|---|---|
| `ivory-50` | `#fefcf9` | Paper | Input backgrounds, list surfaces |
| `ivory-100` | `#fbf7f2` | **Warm ivory** | App canvas (page background) |
| `ivory-200` | `#f5eee5` | Ivory shade | Read-only inputs, nav hover |
| `ivory-300` | `#ece3d8` | Ivory edge | Dividers on ivory |
| `blush-100` | `#fdf0ea` | **Soft blush** | Left glow, active nav item, avatar fallback |
| `blush-200` | `#f9e2d9` | Blush deep | Hover on blush surfaces |
| `champagne-100` | `#f8f1e6` | **Champagne** | Right glow, secondary hover, warning banner |
| `champagne-200` | `#e2d2b4` | Champagne ring | Monogram ring, warning badge |
| `champagne-300` | `#d9c7a3` | Champagne edge | Progress-ring track |
| `petal-100` | `#f7e6e2` | Petal wash | Error banner, danger-zone wash |
| `petal-200` | `#e8c9c2` | **Dusty blush pink** | Petals (`❀`), selection, avatar ring |
| `petal-300` | `#dba9a0` | Petal mid | Danger input border |
| `petal-400` | `#c98c84` | **Dusty rose** | Hearts (`♥`), right ring, progress accent |
| `petal-500` | `#b8746b` | Rose | Focus ring on danger input |
| `petal-600` | `#a25a52` | **Deep rose** | Primary button, links, monogram "V" |
| `petal-700` | `#8c4a43` | Rose dark | Primary hover, danger button, danger text |
| `gold-200` | `#ebdfc4` | Gold wash | Gold tint surfaces |
| `gold-300` | `#dcc79b` | **Antique gold light** | Focus rings |
| `gold-400` | `#cdb27c` | Gold | Logo gradient start |
| `gold-500` | `#c0a068` | **Antique gold** | Left ring, hairlines, input focus border |
| `gold-600` | `#a8894f` | Gold deep | Logo gradient end |
| `gold-700` | `#8f7238` | Gold dark | Eyebrow labels, warning action |
| `gold-800` | `#6f5a28` | Gold darkest | Warning text (AA on champagne) |
| `ink-100` | `#ece5db` | Ink wash | Deepest hairline |
| `ink-200` | `#ddd3c7` | **Hairline** | Card and input borders |
| `ink-300` | `#a99c8e` | **Muted taupe** | Placeholders, tiny captions |
| `ink-400` | `#8a7d70` | **Warm taupe** | Subtitle, secondary text |
| `ink-500` | `#6f6459` | Ink mid | Body copy (AA on white) |
| `ink-700` | `#4a423b` | Ink deep | Form labels |
| `ink-900` | `#2f2a26` | **Espresso** | Headings and primary text |
| `sage-50` | `#eef2ea` | Sage wash | Success banner |
| `sage-200` | `#cdd8c6` | Sage edge | Success hairline |
| `sage-600` | `#5f7a5a` | Sage | Success icon |
| `sage-700` | `#4d6348` | Sage dark | Success text |

## Role map

| Element | Token |
|---|---|
| Page background | `.vowora-canvas` (ivory + three glows) |
| Card | `bg-white` + `border-ink-200/80` |
| Heading | `text-ink-900` (`font-serif` for display sizes) |
| Body copy | `text-ink-500` |
| Label | `text-ink-700` |
| Placeholder | `text-ink-300` |
| Input | `bg-ivory-50 border-ink-200`, focus → `border-gold-500 ring-gold-300/50` |
| Primary button | `bg-petal-600` → hover `petal-700`, white text |
| Secondary button | white + `border-gold-500/70` → hover `bg-champagne-100` |
| Danger button | `bg-petal-700` → hover `petal-600` |
| Hairline rule | `.vowora-rule` (transparent → gold → transparent, 70%) |
| Active nav item | `bg-blush-100 text-petal-700 ring-petal-200/70` |
| Error / warning / success | `petal` / `champagne`+`gold` / `sage` |

## Contrast (WCAG)

Measured pairs — the ones we ship:

| Pair | Ratio | Grade |
|---|---|---|
| `ink-900` on `ivory-100` | 13.30:1 | AAA |
| `ink-900` on white | 14.19:1 | AAA |
| `ink-500` on white | 5.76:1 | AA |
| `ink-400` on white | 4.00:1 | AA (large only) |
| white on `petal-600` | 5.10:1 | AA |
| white on `petal-700` | 6.61:1 | AA |
| `petal-700` on `petal-100` | 5.47:1 | AA |
| `petal-700` on `blush-100` | 5.93:1 | AA |
| `ink-900` on `gold-500` | 5.72:1 | AA |
| `gold-800` on `champagne-100` | 5.91:1 | AA |
| `sage-700` on `sage-50` | 5.80:1 | AA |

Two rules that fall out of this table:

- **Never** put white text on `gold-500`/`gold-600` (2.48:1 / 3.30:1) — gold is an
  accent, not a button fill.
- `ink-300` is decorative only (2.68:1 on white) — use `ink-400` or darker for
  any text that people must read.

## Motion

The loader animations (`vowora-float`, `vowora-breathe`, `vowora-shimmer`,
`vowora-halo`, `vowora-sway`, `vowora-progress-spin`) are pure CSS and switch
off entirely under `prefers-reduced-motion: reduce`.
