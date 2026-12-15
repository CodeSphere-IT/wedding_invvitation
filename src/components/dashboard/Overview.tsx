"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { authedJson } from "@/lib/api";
import type { ProfileResponse } from "@/lib/firebase/types";

type Profile = ProfileResponse["profile"];

export function Overview() {
  const { user, getIdToken, resendVerification } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const token = await getIdToken();
        const data = await authedJson<ProfileResponse>("/api/profile", token, undefined, "GET");
        if (!cancelled) setProfile(data.profile);
      } catch {
        // Profile sync is best-effort; the stored Auth user still renders the page.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getIdToken]);

  const verified = user?.emailVerified ?? false;
  const provider = user?.providerData[0]?.providerId === "google.com" ? "Google" : "Email & password";
  const memberSince = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">Overview</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
          Welcome back, {user?.displayName?.split(" ")[0] ?? "there"} 👋
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          You&apos;re signed in as {user?.email ?? "a guest"}.
        </p>
      </section>

      {!verified ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="flex-1">
            Your email isn&apos;t verified yet — check your inbox for the link we sent.
          </p>
          <button
            type="button"
            onClick={async () => {
              await resendVerification();
              setSent(true);
            }}
            className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white"
          >
            {sent ? "Sent again" : "Resend email"}
          </button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Email status", value: verified ? "Verified" : "Pending", hint: user?.email ?? "" },
          { label: "Sign-in method", value: provider, hint: "Linked to this account" },
          { label: "Member since", value: memberSince, hint: "First sign-in" },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">{card.label}</p>
            <p className="mt-2 text-lg font-semibold text-zinc-900">{card.value}</p>
            <p className="mt-1 truncate text-xs text-zinc-500">{card.hint}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-900">Quick actions</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link
            href="/dashboard/profile"
            className="group rounded-xl border border-zinc-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/50"
          >
            <p className="text-sm font-medium text-zinc-900">Edit your profile</p>
            <p className="mt-1 text-xs text-zinc-500">Update your name and photo.</p>
          </Link>
          <Link
            href="/dashboard/settings"
            className="group rounded-xl border border-zinc-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/50"
          >
            <p className="text-sm font-medium text-zinc-900">Account settings</p>
            <p className="mt-1 text-xs text-zinc-500">Password, verification and deletion.</p>
          </Link>
        </div>
      </section>
    </div>
  );
}
