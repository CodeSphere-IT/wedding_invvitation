"use client";

import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { authedJson } from "@/lib/api";
import type { ProfileResponse } from "@/lib/firebase/types";
import { analyzeSms } from "@/lib/sms/segments";
import { normalizePhone, prettyPhone } from "@/lib/sms/phone";
import { card, eyebrow, field, label, notice, primaryButton, secondaryButton, sectionTitle } from "@/lib/ui";

type SmsRecord = {
  id: string;
  to: string;
  message: string;
  provider: string;
  segments: number;
  characters: number;
  encoding: string;
  costLkr: number;
  simulated: boolean;
  delivered: boolean;
  error: string | null;
  createdAt: string | null;
};

type ListResponse = {
  provider: string;
  ratePerSegment: number;
  messages: SmsRecord[];
};

type SendResponse = { message: SmsRecord };

const TEMPLATES = [
  {
    id: "reminder",
    label: "Reminder",
    text: "Hi {{name}}, a gentle reminder about our wedding on {{date}} at {{venue}}.\n\nDetails and RSVP: {{link}}",
  },
  {
    id: "confirmation",
    label: "Confirmation",
    text: "Thank you {{name}} — you are confirmed for {{date}}.\n\nVenue: {{venue}}\n{{link}}",
  },
  {
    id: "short",
    label: "Short note",
    text: "Hi {{name}}, we saved you a seat on {{date}}. See you at {{venue}}!",
  },
] as const;

const TOKENS = ["name", "date", "venue", "link"] as const;

type Token = (typeof TOKENS)[number];

function substitute(text: string, values: Record<Token, string>): string {
  return TOKENS.reduce(
    (result, token) => result.replaceAll(`{{${token}}}`, values[token] || `{{${token}}}`),
    text,
  );
}

type CustomerGroup = {
  phone: string;
  messages: SmsRecord[];
  totalCostLkr: number;
  totalSegments: number;
};

/** Newest first, one entry per recipient — the cost details live under each one. */
function groupByCustomer(history: SmsRecord[]): CustomerGroup[] {
  const groups = new Map<string, CustomerGroup>();

  for (const item of history) {
    const group = groups.get(item.to) ?? {
      phone: item.to,
      messages: [],
      totalCostLkr: 0,
      totalSegments: 0,
    };
    group.messages.push(item);
    group.totalCostLkr = Math.round((group.totalCostLkr + item.costLkr) * 100) / 100;
    group.totalSegments += item.segments;
    groups.set(item.to, group);
  }

  return [...groups.values()];
}

export function SmsComposer() {
  const { user, getIdToken } = useAuth();

  const [to, setTo] = useState("");
  const [message, setMessage] = useState<string>(TEMPLATES[0].text);
  const [values, setValues] = useState<Record<Token, string>>({
    name: "",
    date: "",
    venue: "",
    link: "",
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadWarning, setLoadWarning] = useState<string | null>(null);
  const [sent, setSent] = useState<SmsRecord | null>(null);
  const [history, setHistory] = useState<SmsRecord[]>([]);
  const [provider, setProvider] = useState<string>("mock");

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const token = await getIdToken();
        const [profile, list] = await Promise.all([
          authedJson<ProfileResponse>("/api/profile", token, undefined, "GET"),
          authedJson<ListResponse>("/api/sms", token, undefined, "GET"),
        ]);
        if (cancelled) return;
        if (profile.profile.phone) setTo(profile.profile.phone);
        setProvider(list.provider);
        setHistory(list.messages);
      } catch (loadError) {
        setLoadWarning(
          loadError instanceof Error
            ? loadError.message
            : "Could not load your saved phone number or history.",
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getIdToken]);

  const customers = groupByCustomer(history);
  const rendered = substitute(message, values);
  const unfilledTokens = [...rendered.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
  const analysis = analyzeSms(rendered);
  const recipient = normalizePhone(to);

  const previewName = values.name || user?.displayName?.split(" ")[0] || "Guest";


  async function handleSend() {
    setBusy(true);
    setError(null);
    setSent(null);

    try {
      const token = await getIdToken();
      const result = await authedJson<SendResponse>("/api/sms", token, {
        to,
        message: rendered,
      });
      setSent(result.message);
      const list = await authedJson<ListResponse>("/api/sms", token, undefined, "GET");
      setHistory(list.messages);
      setProvider(list.provider);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Could not send the message.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className={eyebrow}>Compose</p>
            <h3 className={`mt-1 ${sectionTitle}`}>Send an SMS</h3>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              provider === "mock"
                ? "bg-champagne-100 text-gold-800 ring-1 ring-gold-500/40"
                : "bg-sage-50 text-sage-700"
            }`}
          >
            {provider === "mock" ? "Mock mode — nothing is delivered" : `Live · ${provider}`}
          </span>
        </div>

        {loadWarning ? <p className={`mt-4 ${notice.warning}`}>{loadWarning}</p> : null}

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {/* ── form ─────────────────────────────────────────────── */}
          <div className="space-y-4">
            <label className={label}>
              To
              <input
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className={field}
                placeholder="+94 77 123 4567"
                inputMode="tel"
              />
              <span className="mt-1 block text-xs text-ink-300">
                {recipient ? prettyPhone(recipient) : "Sri Lankan numbers can be typed as 0771234567"}
              </span>
            </label>

            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => setMessage(template.text)}
                  className={`${secondaryButton} px-2.5 py-1.5 text-xs`}
                >
                  {template.label}
                </button>
              ))}
            </div>

            <label className={label}>
              Message
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={7}
                className={`${field} resize-y font-mono text-[0.8125rem] leading-relaxed`}
                placeholder="Type your message…"
              />
            </label>

            <div className="rounded-xl border border-ink-200/80 bg-ivory-50 p-3">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-300">
                Fill the tokens
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {TOKENS.map((token) => (
                  <input
                    key={token}
                    value={values[token]}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, [token]: event.target.value }))
                    }
                    className={`${field} mt-0 py-2 text-xs`}
                    placeholder={`{{${token}}}`}
                  />
                ))}
              </div>
            </div>

            {error ? <p className={notice.error}>{error}</p> : null}

            {sent ? (
              <p className={sent.simulated ? notice.warning : notice.success}>
                {sent.simulated
                  ? `Mock send recorded for ${prettyPhone(sent.to)} — ${sent.segments} segment(s), about Rs ${sent.costLkr.toFixed(2)}. Nothing left the server.`
                  : `Sent to ${prettyPhone(sent.to)} via ${sent.provider} — ${sent.segments} segment(s).`}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={busy || !recipient || rendered.trim().length === 0 || unfilledTokens.length > 0}
                className={`${primaryButton} w-auto`}
              >
                {busy ? "Sending…" : "Send message"}
              </button>
              <button
                type="button"
                onClick={() => setMessage("")}
                className={`${secondaryButton} px-3 py-1.5 text-xs`}
              >
                Clear
              </button>
              {unfilledTokens.length > 0 ? (
                <p className="text-xs text-gold-800">
                  Fill or remove the unused tokens: {[...new Set(unfilledTokens)].map((t) => `{{${t}}}`).join(", ")}
                </p>
              ) : null}
            </div>
          </div>

          {/* ── preview ──────────────────────────────────────────── */}
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-300">
              Preview
            </p>
            <div className="rounded-2xl bg-blush-100/70 p-3 ring-1 ring-ink-200/60">
              <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-ink-200/50">
                <p className="text-[0.65rem] uppercase tracking-[0.14em] text-ink-300">
                  SMS · {prettyPhone(recipient)}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-900">
                  {rendered.replaceAll("{{name}}", previewName) || "Nothing to preview yet."}
                </p>
              </div>
            </div>

            {analysis.hasUnicode ? (
              <p className="rounded-lg bg-champagne-100 p-2.5 text-xs text-gold-800">
                Emoji or non-Latin characters make this a 2-part message (UCS-2).
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className={card}>
        <div className="flex items-center justify-between">
          <h3 className={sectionTitle}>Customers</h3>
          <span className="text-xs text-ink-300">
            {customers.length} customer{customers.length === 1 ? "" : "s"} · {history.length}{" "}
            message{history.length === 1 ? "" : "s"}
          </span>
        </div>

        {customers.length === 0 ? (
          <p className="mt-3 text-sm text-ink-400">Nothing sent yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {customers.map((customer) => (
              <li key={customer.phone} className="rounded-xl border border-ink-200/80">
                <details className="group">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 p-3 text-sm">
                    <span className="font-medium text-ink-900">
                      {prettyPhone(customer.phone)}
                    </span>
                    <span className="text-xs text-ink-400">
                      {customer.messages.length} message
                      {customer.messages.length === 1 ? "" : "s"} · Rs{" "}
                      {customer.totalCostLkr.toFixed(2)} · {customer.totalSegments} segment
                      {customer.totalSegments === 1 ? "" : "s"}
                    </span>
                    <span className="ml-auto text-xs text-ink-300 group-open:hidden">expand</span>
                    <span className="ml-auto hidden text-xs text-ink-300 group-open:inline">
                      collapse
                    </span>
                  </summary>

                  <ul className="space-y-3 border-t border-ink-200/70 p-3">
                    {customer.messages.map((item) => (
                      <li key={item.id} className="rounded-lg bg-ivory-50 p-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-400">
                          <span>{item.createdAt ? new Date(item.createdAt).toLocaleString() : "—"}</span>
                          <span>·</span>
                          <span>{item.characters} chars</span>
                          <span>·</span>
                          <span>{item.encoding}</span>
                          <span>·</span>
                          <span>{item.segments} segment(s)</span>
                          <span>·</span>
                          <span>Rs {item.costLkr.toFixed(2)}</span>
                          <span
                            className={`ml-auto rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${
                              item.simulated
                                ? "bg-champagne-100 text-gold-800"
                                : item.delivered
                                  ? "bg-sage-50 text-sage-700"
                                  : "bg-petal-100 text-petal-700"
                            }`}
                          >
                            {item.simulated ? "mock" : item.delivered ? item.provider : "failed"}
                          </span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-700">
                          {item.message}
                        </p>
                        {item.error ? (
                          <p className="mt-2 text-xs text-petal-700">{item.error}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
