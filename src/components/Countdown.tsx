"use client";

import { useSyncExternalStore } from "react";

type Parts = { days: number; hours: number; minutes: number; seconds: number };

/** Ticking clock as an external store — no setState inside effects. */
function useNowSeconds() {
  return useSyncExternalStore(
    (onChange) => {
      const timer = window.setInterval(onChange, 1000);
      return () => window.clearInterval(timer);
    },
    () => Math.floor(Date.now() / 1000),
    // Server snapshot: 0 means "not hydrated yet" → render placeholders.
    () => 0,
  );
}

function diff(target: number, nowMs: number): Parts {
  const remaining = Math.max(0, target - nowMs);
  const seconds = Math.floor(remaining / 1000);
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}

const UNITS: Array<{ key: keyof Parts; label: string }> = [
  { key: "days", label: "Days" },
  { key: "hours", label: "Hours" },
  { key: "minutes", label: "Minutes" },
  { key: "seconds", label: "Seconds" },
];

export function Countdown({ isoDate }: { isoDate: string }) {
  const target = new Date(isoDate).getTime();
  const nowSeconds = useNowSeconds();
  const parts = nowSeconds === 0 ? null : diff(target, nowSeconds * 1000);
  const isPast = parts !== null && target <= nowSeconds * 1000;

  return (
    <div className="grid grid-cols-4 gap-3 sm:gap-6">
      {UNITS.map(({ key, label }) => (
        <div key={key} className="text-center">
          <div className="font-serif text-3xl text-ink tabular-nums sm:text-4xl">
            {parts ? String(parts[key]).padStart(2, "0") : "––"}
          </div>
          <div className="mt-1 text-[0.625rem] uppercase tracking-[0.2em] text-ink-muted">
            {label}
          </div>
        </div>
      ))}
      {isPast ? (
        <p className="col-span-4 mt-2 font-serif text-lg text-rose-deep">
          Today is the day — thank you for celebrating with us.
        </p>
      ) : null}
    </div>
  );
}
