"use client";

import { APP_NAME } from "@/lib/brand";

/** Deterministic pseudo-random so server and client markup match. */
function seeded(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

const PETALS = Array.from({ length: 14 }, (_, index) => {
  const rand = (offset: number) => seeded(index + 1 + offset);
  return {
    id: index,
    left: Math.round(rand(0) * 96),
    drift: Math.round((rand(1) - 0.5) * 140),
    delay: Number((rand(2) * 12).toFixed(2)),
    duration: Number((13 + rand(3) * 10).toFixed(2)),
    size: Number((0.6 + rand(4) * 0.9).toFixed(2)),
    heart: rand(5) > 0.55,
  };
});

type WeddingLoaderProps = {
  subtitle?: string;
  hint?: React.ReactNode;
  /** Shows the gold progress ring under the subtitle (connecting state). */
  progress?: boolean;
  /** Compact version keeps the same look but with less padding. */
  compact?: boolean;
};

/**
 * Wedding-themed loading / placeholder screen: two interlocking gold rings,
 * falling petals and the Vowora monogram. Pure CSS animation (see globals.css),
 * disabled automatically for `prefers-reduced-motion`.
 */
export function WeddingLoader({
  subtitle,
  hint,
  progress = false,
  compact = false,
}: WeddingLoaderProps) {
  return (
    <div
      className={`vowora-canvas relative isolate flex w-full items-center justify-center overflow-hidden ${
        compact ? "py-16" : "min-h-screen"
      }`}
    >
      {/* petals */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {PETALS.map((petal) => (
          <span
            key={petal.id}
            className={`lodge-petal select-none ${petal.heart ? "lodge-heart" : ""}`}
            style={{
              left: `${petal.left}%`,
              fontSize: `${petal.size}rem`,
              animationDelay: `${petal.delay}s`,
              animationDuration: `${petal.duration}s`,
              ["--drift" as string]: `${petal.drift}px`,
            }}
          >
            {petal.heart ? "♥" : "❀"}
          </span>
        ))}
      </div>

      <div className="relative flex flex-col items-center px-6 text-center">
        {/* interlocking rings + monogram */}
        <div className="relative flex h-28 w-40 items-center justify-center">
          <span className="lodge-ring absolute left-4 h-20 w-20 rounded-full border-2 border-gold-500" />
          <span className="lodge-ring lodge-ring-b absolute right-4 h-20 w-20 rounded-full border-2 border-petal-400" />
          <span className="lodge-halo relative z-10 grid h-16 w-16 place-items-center rounded-full bg-white/85 font-serif text-2xl text-petal-600 shadow-sm ring-1 ring-champagne-200">
            <span className="overflow-hidden relative inline-block h-7 w-6">
              <span className="inline-block">{APP_NAME.charAt(0)}</span>
              <span className="lodge-shimmer pointer-events-none absolute inset-y-0 -left-2 w-3 bg-gradient-to-r from-transparent via-white/90 to-transparent" />
            </span>
          </span>
        </div>

        <h1 className="mt-7 font-serif text-xl uppercase tracking-[0.45em] text-ink-900">
          {APP_NAME}
        </h1>
        <div className="vowora-rule mt-3 w-24" />
        <p className="mt-4 text-[0.65rem] uppercase tracking-[0.32em] text-ink-400">
          {subtitle ?? "Wedding planning"}
        </p>

        {progress ? (
          <div className="mt-7 flex flex-col items-center gap-3" role="status" aria-live="polite">
            <span className="lodge-progress" aria-hidden="true" />
            <span className="sr-only">Connecting…</span>
          </div>
        ) : null}

        {hint ? (
          <p className="mt-6 max-w-xs text-xs leading-relaxed text-ink-300">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}
