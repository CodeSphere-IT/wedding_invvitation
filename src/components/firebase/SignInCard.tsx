"use client";

import Image from "next/image";

import { useAuth } from "./AuthProvider";

export function SignInCard() {
  const { user, loading, configured, error, signInWithGoogle, signOut, clearError } = useAuth();

  if (!configured) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
        <p className="font-medium">Firebase is not connected yet</p>
        <p className="mt-1">
          Add your web config to <code className="rounded bg-white/70 px-1">.env.local</code> — see{" "}
          <code className="rounded bg-white/70 px-1">FIREBASE.md</code> for the exact keys.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-stone-100" />
    );
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      {user ? (
        <div className="flex items-center gap-3">
          {user.photoURL ? (
            <Image
              src={user.photoURL}
              alt={user.displayName ?? "Guest"}
              width={40}
              height={40}
              className="h-10 w-10 rounded-full"
              unoptimized
            />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              {(user.displayName ?? user.email ?? "G").charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-stone-900">
              {user.displayName ?? "Signed in"}
            </p>
            <p className="truncate text-xs text-stone-500">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-full border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
          >
            Sign out
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-stone-800"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#fff"
              d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.64 4.1-5.35 4.1a5.94 5.94 0 0 1 0-11.88c1.7 0 2.84.72 3.49 1.34l2.38-2.3A9.4 9.4 0 0 0 12 2.5a9.5 9.5 0 1 0 0 19c5.48 0 9.1-3.85 9.1-9.28 0-.62-.07-1.09-.15-1.53Z"
            />
          </svg>
          Continue with Google
        </button>
      )}

      {error ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
          <p className="flex-1">{error}</p>
          <button type="button" onClick={clearError} className="font-medium underline">
            dismiss
          </button>
        </div>
      ) : null}
    </div>
  );
}
