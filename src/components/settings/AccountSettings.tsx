"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { authedJson } from "@/lib/api";
import {
  badge,
  card,
  dangerButton,
  link,
  notice as noticeClass,
  secondaryButton,
  sectionTitle,
} from "@/lib/ui";

export function AccountSettings() {
  const { user, getIdToken, refreshUser, resendVerification, resetPassword, signOut } = useAuth();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const verified = user?.emailVerified ?? false;
  const provider = user?.providerData[0]?.providerId;
  const isPasswordAccount = provider === "password";

  async function handleResend() {
    setMessage(null);
    await resendVerification();
    await refreshUser();
    setMessage("Verification email sent. Check your inbox.");
  }

  async function handlePasswordReset() {
    if (!user?.email) return;
    setMessage(null);
    setError(null);
    try {
      await resetPassword(user.email);
      setMessage(`Password reset link sent to ${user.email}.`);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Could not send the reset link.");
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const token = await getIdToken();
      await authedJson<{ ok: true }>("/api/profile", token, undefined, "DELETE");
      await signOut();
      router.replace("/register");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete the account.");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className={card}>
        <h3 className={sectionTitle}>Email &amp; verification</h3>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-sm text-ink-700">{user?.email}</p>
          <span className={verified ? badge.success : badge.warning}>
            {verified ? "Verified" : "Not verified"}
          </span>
          {!verified ? (
            <button
              type="button"
              onClick={() => void handleResend()}
              className={`text-xs ${link}`}
            >
              Resend verification email
            </button>
          ) : null}
        </div>
      </section>

      <section className={card}>
        <h3 className={sectionTitle}>Password</h3>
        <p className="mt-1 text-sm text-ink-500">
          {isPasswordAccount
            ? "We'll email you a secure link to set a new password."
            : "This account signs in with Google, so there's no password to manage."}
        </p>
        {isPasswordAccount ? (
          <button
            type="button"
            onClick={() => void handlePasswordReset()}
            className={`mt-4 ${secondaryButton}`}
          >
            Send password reset link
          </button>
        ) : null}
      </section>

      <section className={card}>
        <h3 className={sectionTitle}>Session</h3>
        <p className="mt-1 text-sm text-ink-500">Sign out of this browser.</p>
        <button
          type="button"
          onClick={() => void signOut()}
          className={`mt-4 ${secondaryButton}`}
        >
          Sign out
        </button>
      </section>

      <section className="rounded-2xl border border-petal-200 bg-petal-100/50 p-6">
        <h3 className="text-sm font-semibold text-petal-700">Danger zone</h3>
        <p className="mt-1 text-sm text-petal-700/90">
          Deleting your account removes your sign-in and profile permanently. This cannot be undone.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder="Type DELETE to confirm"
            className="w-56 rounded-lg border border-petal-300 bg-white px-3 py-2 text-sm text-ink-900 outline-none transition placeholder:text-ink-300 focus:border-petal-500 focus:ring-2 focus:ring-petal-200"
          />
          <button
            type="button"
            disabled={confirmText !== "DELETE" || deleting}
            onClick={() => void handleDelete()}
            className={dangerButton}
          >
            {deleting ? "Deleting…" : "Delete account"}
          </button>
        </div>
      </section>

      {message ? <p className={noticeClass.success}>{message}</p> : null}
      {error ? <p className={noticeClass.error}>{error}</p> : null}
    </div>
  );
}
