/**
 * Falling petals + hearts, shared by the loading screen and the auth pages.
 *
 * The layout is deterministic (a seeded pseudo-random) so the server and the
 * client produce identical markup — no hydration mismatch. Pure CSS animation,
 * see `.lodge-petal` in globals.css; it stops for `prefers-reduced-motion`.
 */

function seeded(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

const PETALS = Array.from({ length: 22 }, (_, index) => {
  const rand = (offset: number) => seeded(index + 1 + offset);
  return {
    id: index,
    left: Math.round(rand(0) * 96),
    drift: Math.round((rand(1) - 0.5) * 140),
    delay: Number((rand(2) * 14).toFixed(2)),
    duration: Number((13 + rand(3) * 12).toFixed(2)),
    size: Number((0.6 + rand(4) * 0.9).toFixed(2)),
    heart: rand(5) > 0.55,
  };
});

export function Petals({ count = 14, className = "" }: { count?: number; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {PETALS.slice(0, count).map((petal) => (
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
  );
}
