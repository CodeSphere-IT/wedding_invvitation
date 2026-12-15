"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { WeddingLoader } from "@/components/brand/WeddingLoader";

/** Entry point: send signed-in users to the dashboard, everyone else to login. */
export default function Home() {
  const { user, loading, configured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? "/dashboard" : "/login");
  }, [loading, user, router]);

  if (configured) {
    return <WeddingLoader subtitle="Taking you to your dashboard…" />;
  }

  return (
    <WeddingLoader
      subtitle="Almost ready"
      hint="Firebase isn't connected yet — add your keys to .env.local (see FIREBASE.md)."
    />
  );
}
