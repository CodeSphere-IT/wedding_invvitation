"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { eyebrow, field, label, link, muted, notice, pageTitle, primaryButton } from "@/lib/ui";

export default function RegisterPage() {
  const { user, loading, signUpWithEmail } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    if (password.length < 8) {
      setLocalError("Use at least 8 characters for your password.");
      return;
    }
    if (password !== confirm) {
      setLocalError("Passwords don't match.");
      return;
    }

    setBusy(true);
    try {
      await signUpWithEmail(name, email, password);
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
        <p className={eyebrow}>Start here</p>
        <h1 className={`mt-2 ${pageTitle}`}>Create your account</h1>
        <p className={`mt-1 ${muted}`}>Takes less than a minute.</p>
      </div>

      <GoogleButton label="Sign up with Google" />

      <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-ink-300">
        <span className="h-px flex-1 bg-ink-200" />
        or
        <span className="h-px flex-1 bg-ink-200" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className={label}>
          Full name
          <input
            required
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={field}
            placeholder="Nimal Perera"
          />
        </label>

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

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Password
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={field}
              placeholder="8+ characters"
            />
          </label>

          <label className={label}>
            Confirm
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className={field}
              placeholder="Repeat password"
            />
          </label>
        </div>

        {localError ? <p className={notice.error}>{localError}</p> : null}
        <AuthAlert />

        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Creating account…" : "Create account"}
        </button>

        <p className="text-center text-xs text-ink-400">
          We&apos;ll send a verification link to your email.
        </p>
      </form>

      <p className="text-center text-sm text-ink-500">
        Already have an account?{" "}
        <Link href="/login" className={link}>
          Sign in
        </Link>
      </p>
    </div>
  );
}
