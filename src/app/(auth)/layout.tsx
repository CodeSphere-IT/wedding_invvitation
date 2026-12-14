import Link from "next/link";

import { APP_NAME } from "@/lib/brand";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-zinc-50 px-4 py-12">
      <Link href="/" className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
          {APP_NAME.charAt(0)}
        </span>
        <span className="text-lg font-semibold tracking-tight text-zinc-900">{APP_NAME}</span>
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        {children}
      </div>

      <p className="text-xs text-zinc-400">© {APP_NAME}. All rights reserved.</p>
    </div>
  );
}
