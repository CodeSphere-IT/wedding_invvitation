import Link from "next/link";

import { Petals } from "@/components/brand/Petals";
import { APP_NAME, FOOTER_NOTE } from "@/lib/brand";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="vowora-canvas relative isolate flex min-h-screen flex-col items-center justify-center gap-8 overflow-hidden px-4 py-12">
      {/* drifting watercolor flowers — two layers for depth */}
      <div aria-hidden="true" className="vowora-flowers" />
      <div aria-hidden="true" className="vowora-flowers vowora-flowers-deep" />
      <Petals count={10} className="opacity-80" />

      <Link href="/" className="relative z-10 flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-sm font-bold text-white shadow-sm">
          {APP_NAME.charAt(0)}
        </span>
        <span className="font-serif text-lg font-semibold uppercase tracking-[0.18em] text-ink-900">
          {APP_NAME}
        </span>
      </Link>

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-ink-200/80 bg-white/95 p-6 shadow-[0_1px_2px_rgba(47,42,38,0.04),0_24px_48px_-40px_rgba(47,42,38,0.45)] backdrop-blur-sm sm:p-8">
        {children}
      </div>

      <p className="relative z-10 flex flex-wrap items-center justify-center gap-2 text-xs text-ink-400">
        <Link href="/templates" className="underline-offset-2 transition hover:text-petal-600 hover:underline">
          Invitation designs
        </Link>
        <span aria-hidden="true">·</span>
        {FOOTER_NOTE}
      </p>
    </div>
  );
}
