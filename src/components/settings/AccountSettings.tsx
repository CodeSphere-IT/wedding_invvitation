"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { authedJson } from "@/lib/api";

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

  return(
    <div className="space-y-6">
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-900">Email & verification</h3>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-sm text-zinc-600">{user?.email}</p>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              verified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
            }`}
          >
            {verified ? "Verified" : "Not verified"}
          </span>
          {!verified ? (
            <button
              type="button"
              onClick={() => void handleResend()}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Resend verification email
            </button>
          ) : null}
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-900">Password</h3>
        <p className="mt-1 text-sm text-zinc-500">
          {isPasswordAccount
            ? "We'll email you a secure link to set a new password."
            : "This account signs in with Google, so there's no password to manage."}
        </p>
        {isPasswordAccount ? (
          <button
            type="button"
            onClick={() => void handlePasswordReset()}
            className="mt-4 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
          >
            Send password reset link
          </button>
        ) : null}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-900">Session</h3>
        <p className="mt-1 text-sm text-zinc-500">Sign out of this browser.</p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-4 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
        >
          Sign out
        </button>
      </section>

      <section className="rounded-2xl border border-rose-200 bg-rose-50/60 p-6">
        <h3 className="text-sm font-semibold text-rose-900">Danger zone</h3>
        <p className="mt-1 text-sm text-rose-700">
          Deleting your account removes your sign-in and profile permanently. This cannot be undone.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder="Type DELETE to confirm"
            className="w-56 rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-rose-200"
          />
          <button
            type="button"
            disabled={confirmText !== "DELETE" || deleting}
            onClick={() => void handleDelete()}
            className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-rose-700 disabled:opacity-40"
          >
            {deleting ? "Deleting…" : "Delete account"}
          </button>
        </div>
      </section>

      {message ? (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>
      ) : null}
      {error ? <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
