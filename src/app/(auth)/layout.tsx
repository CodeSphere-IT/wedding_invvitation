import Link from "next/link";

import { APP_NAME } from "@/lib/brand";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="vowora-canvas flex min-h-screen flex-col items-center justify-center gap-8 px-4 py-12">
      <Link href="/" className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-sm font-bold text-white shadow-sm">
          {APP_NAME.charAt(0)}
        </span>
        <span className="font-serif text-lg font-semibold tracking-[0.18em] text-ink-900 uppercase">
          {APP_NAME}
        </span>
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-ink-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(47,42,38,0.04),0_24px_48px_-40px_rgba(47,42,38,0.45)] sm:p-8">
        {children}
      </div>

      <p className="text-xs text-ink-400">© {APP_NAME}. All rights reserved.</p>
    </div>
  );
}
