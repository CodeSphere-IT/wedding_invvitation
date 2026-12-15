"use client";

import Link from "next/link";
import { useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { eyebrow, field, label, link, muted, notice, pageTitle, primaryButton } from "@/lib/ui";

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await resetPassword(email);
      setSent(true);
    } catch {
      // Error text is surfaced by <AuthAlert /> on the login page; keep quiet here.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>No worries</p>
        <h1 className={`mt-2 ${pageTitle}`}>Reset your password</h1>
        <p className={`mt-1 ${muted}`}>
          Enter your email and we&apos;ll send you a secure reset link.
        </p>
      </div>

      {sent ? (
        <div className={notice.success}>
          If an account exists for <strong>{email}</strong>, a reset link is on its way. Check your
          inbox (and spam folder).
        </div>
      ) : (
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

          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}

      <p className="text-center text-sm text-ink-500">
        <Link href="/login" className={link}>
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
