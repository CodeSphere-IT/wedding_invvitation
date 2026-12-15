"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { WeddingLoader } from "@/components/brand/WeddingLoader";

/** Entry point: send signed-in users to the dashboard, everyone else to login. */
export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? "/dashboard" : "/login");
  }, [loading, user, router]);

  return <WeddingLoader subtitle="Connecting" progress />;
}
