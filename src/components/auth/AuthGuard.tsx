"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuth } from "./AuthProvider";

/** Client-side route protection — Firebase sessions live in the browser. When
 * this app grows a server-side session (cookies), move the check to middleware. */
export function AuthGuard({ children }: { children: ReactNode }) {
  const { user, loading, configured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && configured && !user) router.replace("/login");
  }, [loading, configured, user, router]);

  if (!configured) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="max-w-md rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-medium">Firebase is not configured</p>
          <p className="mt-1">
            Copy <code className="rounded bg-white/70 px-1">.env.example</code> to{" "}
            <code className="rounded bg-white/70 px-1">.env.local</code> and fill in your Firebase
            web config, then restart the dev server.
          </p>
        </div>
      </div>
    );
  }

  if (loading || !user) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-indigo-600" />
      </div>
    );
  }

  return <>{children}</>;
}
