"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { WeddingLoader } from "@/components/brand/WeddingLoader";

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
      <WeddingLoader
        subtitle="Almost ready"
        hint={
          <>
            Firebase isn&apos;t connected yet — add your keys to{" "}
            <code className="rounded bg-white/70 px-1">.env.local</code> (see{" "}
            <code className="rounded bg-white/70 px-1">FIREBASE.md</code>) and restart the dev
            server.
          </>
        }
      />
    );
  }

  if (loading || !user) {
    return <WeddingLoader subtitle="Preparing your day…" />;
  }

  return <>{children}</>;
}
