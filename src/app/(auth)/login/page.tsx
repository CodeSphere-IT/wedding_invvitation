"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { eyebrow, field, label, link, muted, pageTitle, primaryButton } from "@/lib/ui";

export default function LoginPage() {
  const { user, loading, signInWithEmail } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await signInWithEmail(email, password);
      router.replace("/dashboard");
    } catch {
      // Error text is surfaced by <AuthAlert />.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>Welcome back</p>
        <h1 className={`mt-2 ${pageTitle}`}>Sign in</h1>
        <p className={`mt-1 ${muted}`}>Pick how you want to continue.</p>
      </div>

      <GoogleButton />

      <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-ink-300">
        <span className="h-px flex-1 bg-ink-200" />
        or
        <span className="h-px flex-1 bg-ink-200" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className={label}>
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={field}
            placeholder="you@example.com"
          />
        </label>

        <label className={label}>
          <span className="flex items-baseline justify-between">
            Password
            <Link href="/forgot-password" className={`text-xs ${link}`}>
              Forgot?
            </Link>
          </span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={field}
            placeholder="••••••••"
          />
        </label>

        <AuthAlert />

        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="text-center text-sm text-ink-500">
        New here?{" "}
        <Link href="/register" className={link}>
          Create an account
        </Link>
      </p>
    </div>
  );
}
