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

  // Keep the UI clean, but tell developers where to look in the console.
  useEffect(() => {
    if (configured) return;
    console.warn(
      "[Vowora] Firebase is not configured. Copy .env.example to .env.local, fill in the Firebase " +
        "web config + Admin service account (see FIREBASE.md), then restart the dev server.",
    );
  }, [configured]);

  useEffect(() => {
    if (!loading && configured && !user) router.replace("/login");
  }, [loading, configured, user, router]);

  if (!configured) {
    return <WeddingLoader subtitle="Connecting" progress />;
  }

  if (loading || !user) {
    return <WeddingLoader subtitle="Preparing your day…" progress />;
  }

  return <>{children}</>;
}
