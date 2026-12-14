"use client";

import { useState } from "react";

import { useAuth } from "@/components/firebase/AuthProvider";
import { authedJson } from "@/lib/api";

const PRESETS = [1000, 2500, 5000, 10000];

type CheckoutResponse = {
  checkoutUrl: string;
  fields: Record<string, string>;
};

/**
 * Starts a PayHere checkout. The order is created and hashed server-side
 * (`/api/payments/create`) so the merchant secret never reaches the browser;
 * PayHere then posts the result to `/api/payments/notify`.
 */
export function GiftContribution() {
  const { user, configured, getIdToken } = useAuth();
  const [amount, setAmount] = useState(2500);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    setBusy(true);
    setError(null);

    try {
      const token = await getIdToken();
      const checkout = await authedJson<CheckoutResponse>("/api/payments/create", token, {
        amount,
        phone,
        purpose: "Wedding gift",
      });

      const form = document.createElement("form");
      form.method = "POST";
      form.action = checkout.checkoutUrl;
      for (const [name, value] of Object.entries(checkout.fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not start the payment.");
      setBusy(false);
    }
  }

  if (!configured) return null;

  if (!user) {
    return (
      <p className="rounded-2xl border border-dashed border-stone-300 p-5 text-sm text-stone-500">
        Sign in to send a gift contribution.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div>
        <p className="text-sm font-medium text-stone-900">Send a gift</p>
        <p className="mt-1 text-xs text-stone-500">
          Secure card / bank payment via PayHere. 100% goes to the couple.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setAmount(preset)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              amount === preset
                ? "border-rose-500 bg-rose-50 text-rose-700"
                : "border-stone-300 text-stone-700 hover:bg-stone-50"
            }`}
          >
            LKR {preset.toLocaleString("en-LK")}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm text-stone-700">
          Amount (LKR)
          <input
            type="number"
            min={100}
            step={100}
            value={amount}
            onChange={(event) => setAmount(Number(event.target.value))}
            className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2"
          />
        </label>
        <label className="text-sm text-stone-700">
          Phone
          <input
            type="tel"
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="07XXXXXXXX"
            className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2"
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={busy || amount < 100}
        className="w-full rounded-full bg-stone-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-stone-800 disabled:opacity-60"
      >
        {busy ? "Redirecting to PayHere…" : `Pay LKR ${amount.toLocaleString("en-LK")}`}
      </button>

      {error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
    </form>
  );
}
