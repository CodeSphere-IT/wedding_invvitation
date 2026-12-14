"use client";

import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/firebase/AuthProvider";
import { authedJson } from "@/lib/api";
import { getFirebaseDb } from "@/lib/firebase/client";
import type { Wish } from "@/lib/firebase/types";

export function WishesBoard() {
  const { user, configured, getIdToken } = useAuth();
  const [wishes, setWishes] = useState<Wish[] | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Public read via the client SDK — realtime, no server round trip.
  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;

    const wishesQuery = query(collection(db, "wishes"), orderBy("createdAt", "desc"), limit(30));
    const unsubscribe = onSnapshot(
      wishesQuery,
      (snapshot) => {
        setWishes(
          snapshot.docs.map((doc) => ({ id: doc.id, ...(doc.data() as Omit<Wish, "id">) })),
        );
      },
      (snapshotError) => {
        setError(snapshotError.message);
        setWishes([]);
      },
    );

    return unsubscribe;
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) return;

    setBusy(true);
    setError(null);

    try {
      const token = await getIdToken();
      await authedJson<{ id: string }>("/api/wishes", token, { message: trimmed });
      setMessage("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not post your wish.");
    } finally {
      setBusy(false);
    }
  }

  if (!configured) return null;

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={280}
          rows={3}
          placeholder={user ? "Leave a wish for the couple…" : "Sign in to leave a wish…"}
          disabled={!user || busy}
          className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm disabled:bg-stone-50"
        />
        <div className="flex items-center justify-between text-xs text-stone-500">
          <span>{message.length}/280</span>
          <button
            type="submit"
            disabled={!user || busy || message.trim().length === 0}
            className="rounded-full border border-stone-900 px-4 py-2 text-xs font-medium text-stone-900 transition hover:bg-stone-900 hover:text-white disabled:opacity-40"
          >
            {busy ? "Sending…" : "Send wish"}
          </button>
        </div>
      </form>

      {error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}

      {wishes === null ? (
        <p className="text-sm text-stone-400">Loading wishes…</p>
      ) : wishes.length === 0 ? (
        <p className="text-sm text-stone-400">No wishes yet — be the first.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {wishes.map((wish) => (
            <li key={wish.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-stone-800">{wish.message}</p>
              <p className="mt-2 text-xs text-stone-500">— {wish.displayName}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
