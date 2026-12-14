"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { APP_NAME } from "@/lib/brand";

/** Entry point: send signed-in users to the dashboard, everyone else to login. */
export default function Home() {
  const { user, loading, configured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? "/dashboard" : "/login");
  }, [loading, user, router]);

  return (
    <main className="grid min-h-screen place-items-center bg-zinc-50">
      <div className="flex flex-col items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-600 text-base font-bold text-white">
          {APP_NAME.charAt(0)}
        </span>
        <p className="text-sm text-zinc-400">
          {configured ? "Loading your workspace…" : "Firebase is not configured"}
        </p>
      </div>
    </main>
  );
}
