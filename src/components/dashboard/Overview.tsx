"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { authedJson } from "@/lib/api";
import type { ProfileResponse } from "@/lib/firebase/types";
import { badge, card, eyebrow, notice, sectionTitle, tile } from "@/lib/ui";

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
      <section className={card}>
        <p className={eyebrow}>Overview</p>
        <h2 className="mt-2 font-serif text-2xl tracking-tight text-ink-900">
          Welcome back, {user?.displayName?.split(" ")[0] ?? "there"} 👋
        </h2>
        <div className="vowora-rule mt-4 w-24" />
        <p className="mt-4 text-sm text-ink-500">
          You&apos;re signed in as {user?.email ?? "a guest"}.
          {verified ? (
            <span className={`ml-2 align-middle ${badge.success}`}>Verified</span>
          ) : (
            <span className={`ml-2 align-middle ${badge.warning}`}>Pending</span>
          )}
        </p>
      </section>

      {!verified ? (
        <div className={`flex flex-wrap items-center gap-3 border border-gold-500/40 ${notice.warning}`}>
          <p className="flex-1">
            Your email isn&apos;t verified yet — check your inbox for the link we sent.
          </p>
          <button
            type="button"
            onClick={async () => {
              await resendVerification();
              setSent(true);
            }}
            className="rounded-lg bg-gold-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-gold-800"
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
        ].map((stat) => (
          <div key={stat.label} className={tile}>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-300">
              {stat.label}
            </p>
            <p className="mt-2 text-lg font-semibold text-ink-900">{stat.value}</p>
            <p className="mt-1 truncate text-xs text-ink-400">{stat.hint}</p>
          </div>
        ))}
      </div>

      <section className={card}>
        <h3 className={sectionTitle}>Quick actions</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link
            href="/dashboard/guests"
            className="group rounded-xl border border-ink-200 p-4 transition hover:border-gold-500/60 hover:bg-ivory-50"
          >
            <p className="text-sm font-medium text-ink-900">Guest list & RSVP</p>
            <p className="mt-1 text-xs text-ink-400">Save people in bulk — name, phone, RSVP, note.</p>
          </Link>
          <Link
            href="/dashboard/templates"
            className="group rounded-xl border border-ink-200 p-4 transition hover:border-gold-500/60 hover:bg-ivory-50"
          >
            <p className="text-sm font-medium text-ink-900">Invitation designs</p>
            <p className="mt-1 text-xs text-ink-400">Add a design to the public gallery.</p>
          </Link>
          <Link
            href="/dashboard/profile"
            className="group rounded-xl border border-ink-200 p-4 transition hover:border-gold-500/60 hover:bg-ivory-50"
          >
            <p className="text-sm font-medium text-ink-900">Edit your profile</p>
            <p className="mt-1 text-xs text-ink-400">Update your name and photo.</p>
          </Link>
          <Link
            href="/dashboard/settings"
            className="group rounded-xl border border-ink-200 p-4 transition hover:border-gold-500/60 hover:bg-ivory-50"
          >
            <p className="text-sm font-medium text-ink-900">Account settings</p>
            <p className="mt-1 text-xs text-ink-400">Password, verification and deletion.</p>
          </Link>
        </div>
      </section>
    </div>
  );
}
