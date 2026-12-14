"use client";

import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/firebase/AuthProvider";
import { authedJson } from "@/lib/api";
import { getFirebaseDb } from "@/lib/firebase/client";
import { ATTENDING_OPTIONS, MEAL_OPTIONS } from "@/lib/firebase/types";

type FormState = {
  attending: "yes" | "no" | "maybe";
  guests: number;
  mealPreference: string;
  message: string;
};

const INITIAL: FormState = {
  attending: "yes",
  guests: 1,
  mealPreference: MEAL_OPTIONS[0],
  message: "",
};

type Status =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; existing: boolean }
  | { kind: "error"; message: string };

export function RsvpForm() {
  const { user, configured, getIdToken } = useAuth();
  const [form, setForm] = useState<FormState>(INITIAL);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  // Prefill with the guest's existing RSVP (client-side read, owner-only rules)
  // so they can update it instead of creating a second one.
  useEffect(() => {
    if (!user) return;

    const db = getFirebaseDb();
    if (!db) return;

    let cancelled = false;

    void (async () => {
      try {
        const snapshot = await getDoc(doc(db, "rsvps", user.uid));
        if (cancelled) return;

        if (!snapshot.exists()) {
          setForm(INITIAL);
          return;
        }

        const data = snapshot.data() as Partial<FormState>;
        setForm({
          attending: data.attending ?? INITIAL.attending,
          guests: data.guests ?? INITIAL.guests,
          mealPreference: data.mealPreference ?? INITIAL.mealPreference,
          message: data.message ?? "",
        });
      } catch {
        // Rules/offline issues: keep the local defaults, submitting still works.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus({ kind: "saving" });

    try {
      const token = await getIdToken();
      const result = await authedJson<{ id: string; updated: boolean }>("/api/rsvp", token, form);
      setStatus({ kind: "saved", existing: result.updated });
    } catch (error) {
      setStatus({
        kind: "error",
        message: error instanceof Error ? error.message : "Could not save your RSVP.",
      });
    }
  }

  if (!configured) return null;

  if (!user) {
    return (
      <p className="rounded-2xl border border-dashed border-gold-soft p-5 text-sm text-ink-muted">
        Sign in with Google above to send your RSVP.
      </p>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-gold-soft/50 bg-white p-5 shadow-sm"
    >
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-ink">Will you be joining us?</legend>
        {ATTENDING_OPTIONS.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-gold-soft/50 px-3 py-2 text-sm text-ink-muted transition has-checked:border-gold has-checked:bg-blush/60"
          >
            <input
              type="radio"
              name="attending"
              value={option.value}
              checked={form.attending === option.value}
              onChange={() => setForm((current) => ({ ...current, attending: option.value }))}
              className="accent-rose-soft"
            />
            {option.label}
          </label>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm text-ink-muted">
          Guests
          <select
            value={form.guests}
            onChange={(event) =>
              setForm((current) => ({ ...current, guests: Number(event.target.value) }))
            }
            className="mt-1 w-full rounded-xl border border-gold-soft bg-white px-3 py-2"
          >
            {[1, 2, 3, 4, 5].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm text-ink-muted">
          Meal preference
          <select
            value={form.mealPreference}
            onChange={(event) =>
              setForm((current) => ({ ...current, mealPreference: event.target.value }))
            }
            className="mt-1 w-full rounded-xl border border-gold-soft bg-white px-3 py-2"
          >
            {MEAL_OPTIONS.map((meal) => (
              <option key={meal} value={meal}>
                {meal}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block text-sm text-ink-muted">
        Note for the couple <span className="text-ink-muted/70">(optional)</span>
        <textarea
          value={form.message}
          onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))}
          maxLength={500}
          rows={3}
          className="mt-1 w-full rounded-xl border border-gold-soft px-3 py-2"
          placeholder="Allergies, song requests, a little hello…"
        />
      </label>

      <button
        type="submit"
        disabled={status.kind === "saving"}
        className="w-full rounded-full bg-rose-deep px-4 py-3 text-sm font-medium text-white transition hover:bg-rose-deep disabled:opacity-60"
      >
        {status.kind === "saving" ? "Saving…" : "Send RSVP"}
      </button>

      {status.kind === "saved" ? (
        <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {status.existing ? "Your RSVP was updated. Thank you!" : "RSVP received — thank you!"}
        </p>
      ) : null}

      {status.kind === "error" ? (
        <p className="rounded-xl bg-blush/60 p-3 text-sm text-rose-deep">{status.message}</p>
      ) : null}
    </form>
  );
}
