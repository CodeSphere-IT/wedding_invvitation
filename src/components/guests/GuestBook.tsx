"use client";

import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { authedJson } from "@/lib/api";
import {
  DEFAULT_RSVP,
  MAX_BULK_GUESTS,
  MAX_NOTE_LENGTH,
  RSVP_OPTIONS,
  parseGuestLines,
  type Guest,
  type GuestInput,
  type RsvpStatus,
} from "@/lib/guests/schema";
import { prettyPhone } from "@/lib/sms/phone";
import {
  card,
  eyebrow,
  field,
  label,
  muted,
  notice,
  primaryButton,
  secondaryButton,
  sectionTitle,
  tile,
} from "@/lib/ui";

type ListResponse = { guests: Guest[]; count: number };
type SaveResponse = { created: number; updated: number; rejected: string[]; guests: Guest[] };
type UpdateResponse = { guest: Guest };

type Banner = { kind: "success" | "error" | "warning"; text: string } | null;

/** The RSVP badge doubles as the inline dropdown. */
const RSVP_BADGE: Record<RsvpStatus, string> = {
  joining: "bg-sage-50 text-sage-700 ring-1 ring-sage-700/25",
  not_sure: "bg-champagne-100 text-gold-800 ring-1 ring-gold-500/40",
  cannot: "bg-petal-100 text-petal-700 ring-1 ring-petal-400/40",
};

const emptyForm = (rsvp: RsvpStatus = DEFAULT_RSVP): GuestInput => ({
  name: "",
  phone: "",
  rsvp,
  note: "",
});

function message(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function GuestBook() {
  const { getIdToken } = useAuth();

  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<Banner>(null);

  const [form, setForm] = useState<GuestInput>(emptyForm);
  const [bulkText, setBulkText] = useState("");

  const [filter, setFilter] = useState<"all" | RsvpStatus>("all");
  const [search, setSearch] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const token = await getIdToken();
        const data = await authedJson<ListResponse>("/api/guests", token, undefined, "GET");
        if (!cancelled) setGuests(data.guests);
      } catch (error) {
        if (cancelled) return;
        setBanner({
          kind: "error",
          text: message(error, "Could not load your guest list."),
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getIdToken]);

  const counts = useMemo(
    () => ({
      all: guests.length,
      joining: guests.filter((guest) => guest.rsvp === "joining").length,
      not_sure: guests.filter((guest) => guest.rsvp === "not_sure").length,
      cannot: guests.filter((guest) => guest.rsvp === "cannot").length,
    }),
    [guests],
  );

  const withPhone = useMemo(() => guests.filter((guest) => guest.phone).length, [guests]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const digits = search.replace(/\D/g, "");

    return guests.filter((guest) => {
      if (filter !== "all" && guest.rsvp !== filter) return false;
      if (!needle) return true;
      if (guest.name.toLowerCase().includes(needle)) return true;
      if (digits && guest.phone?.replace(/\D/g, "").includes(digits)) return true;
      return guest.note.toLowerCase().includes(needle);
    });
  }, [guests, filter, search]);

  const parsed = useMemo(() => (bulkText.trim() ? parseGuestLines(bulkText) : null), [bulkText]);

  async function saveOne(event: React.FormEvent) {
    event.preventDefault();
    setBusy("single");
    setBanner(null);

    try {
      const token = await getIdToken();
      const saved = await authedJson<SaveResponse>("/api/guests", token, form);
      setGuests(saved.guests);
      setForm(emptyForm(form.rsvp));
      setBanner({
        kind: "success",
        text:
          saved.updated > 0
            ? `${form.name.trim()} was already on the list — details updated.`
            : `${form.name.trim()} saved to your guest list.`,
      });
    } catch (error) {
      setBanner({ kind: "error", text: message(error, "Could not save that guest.") });
    } finally {
      setBusy(null);
    }
  }

  async function saveBulk() {
    const list = parseGuestLines(bulkText);
    if (list.guests.length === 0) {
      setBanner({
        kind: "error",
        text: list.errors[0] ?? "Nothing to save yet — paste one guest per line.",
      });
      return;
    }

    setBusy("bulk");
    setBanner(null);

    try {
      const token = await getIdToken();
      const saved = await authedJson<SaveResponse>("/api/guests", token, { guests: list.guests });
      setGuests(saved.guests);
      setBulkText("");

      const parts = [`${saved.created} guest${saved.created === 1 ? "" : "s"} saved`];
      if (saved.updated > 0) parts.push(`${saved.updated} updated`);
      if (saved.rejected.length > 0) parts.push(`${saved.rejected.length} skipped`);

      setBanner({
        kind: saved.rejected.length > 0 ? "warning" : "success",
        text: `${parts.join(" · ")}.${saved.rejected[0] ? ` ${saved.rejected[0]}` : ""}`,
      });
    } catch (error) {
      setBanner({ kind: "error", text: message(error, "Could not save that list.") });
    } finally {
      setBusy(null);
    }
  }

  async function changeRsvp(guest: Guest, rsvp: RsvpStatus) {
    const before = guests;
    setGuests((current) =>
      current.map((item) => (item.id === guest.id ? { ...item, rsvp } : item)),
    );
    setBusy(guest.id);

    try {
      const token = await getIdToken();
      const updated = await authedJson<UpdateResponse>("/api/guests", token, {
        id: guest.id,
        rsvp,
      });
      setGuests((current) =>
        current.map((item) => (item.id === guest.id ? updated.guest : item)),
      );
    } catch (error) {
      setGuests(before);
      setBanner({ kind: "error", text: message(error, "Could not update the RSVP.") });
    } finally {
      setBusy(null);
    }
  }

  async function saveNote(guest: Guest) {
    setBusy(guest.id);

    try {
      const token = await getIdToken();
      const updated = await authedJson<UpdateResponse>("/api/guests", token, {
        id: guest.id,
        note: noteDraft,
      });
      setGuests((current) =>
        current.map((item) => (item.id === guest.id ? updated.guest : item)),
      );
      setNoteFor(null);
      setNoteDraft("");
    } catch (error) {
      setBanner({ kind: "error", text: message(error, "Could not save that note.") });
    } finally {
      setBusy(null);
    }
  }

  async function removeGuest(guest: Guest) {
    setBusy(guest.id);

    try {
      const token = await getIdToken();
      await authedJson<{ id: string }>(`/api/guests?id=${encodeURIComponent(guest.id)}`, token, {
        id: guest.id,
      }, "DELETE");
      setGuests((current) => current.filter((item) => item.id !== guest.id));
      setConfirmId(null);
      setBanner({ kind: "success", text: `${guest.name} removed from the list.` });
    } catch (error) {
      setBanner({ kind: "error", text: message(error, "Could not remove that guest.") });
    } finally {
      setBusy(null);
    }
  }

  const filters: { value: "all" | RsvpStatus; label: string; count: number }[] = [
    { value: "all", label: "Everyone", count: counts.all },
    { value: "joining", label: "Joining", count: counts.joining },
    { value: "not_sure", label: "Not sure", count: counts.not_sure },
    { value: "cannot", label: "Can't join", count: counts.cannot },
  ];

  return (
    <div className="space-y-6">
      {banner ? (
        <p
          className={notice[banner.kind]}
          role={banner.kind === "error" ? "alert" : "status"}
        >
          {banner.text}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Guests", value: counts.all, hint: `${withPhone} with a phone number` },
          { label: "Joining", value: counts.joining, hint: "Coming to the wedding" },
          { label: "Not sure yet", value: counts.not_sure, hint: "Still deciding" },
          { label: "Can't join", value: counts.cannot, hint: "Sending regrets" },
        ].map((stat) => (
          <div key={stat.label} className={tile}>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-300">
              {stat.label}
            </p>
            <p className="mt-2 text-lg font-semibold text-ink-900">{stat.value}</p>
            <p className="mt-1 truncate text-xs text-ink-400">{stat.hint}</p>
          </div>
        ))}
      </div>

      {/* ── one guest ─────────────────────────────────────────────── */}
      <section className={card}>
        <p className={eyebrow}>Add</p>
        <h3 className={`mt-1 ${sectionTitle}`}>Save a guest</h3>
        <p className={`mt-1 ${muted}`}>
          Name, phone number, RSVP and a note — everything is stored under your account.
        </p>

        <form onSubmit={(event) => void saveOne(event)} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Name
              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                className={field}
                placeholder="Nimal Perera"
                required
                autoComplete="off"
              />
            </label>

            <label className={label}>
              Phone number
              <input
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                className={field}
                placeholder="0771234567"
                inputMode="tel"
                autoComplete="off"
              />
              <span className="mt-1 block text-xs text-ink-300">
                Optional — needed later to SMS this guest.
              </span>
            </label>
          </div>

          <label className={label}>
            RSVP
            <select
              value={form.rsvp}
              onChange={(event) =>
                setForm({ ...form, rsvp: event.target.value as RsvpStatus })
              }
              className={field}
            >
              {RSVP_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className={label}>
            Leave a note
            <textarea
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
              rows={3}
              maxLength={MAX_NOTE_LENGTH}
              className={`${field} resize-y`}
              placeholder="Vegetarian meal, arriving with two children…"
            />
            <span className="mt-1 block text-xs text-ink-300">
              {form.note.length}/{MAX_NOTE_LENGTH}
            </span>
          </label>

          <button
            type="submit"
            disabled={busy === "single" || form.name.trim().length === 0}
            className={`${primaryButton} w-auto`}
          >
            {busy === "single" ? "Saving…" : "Save guest"}
          </button>
        </form>
      </section>

      {/* ── many guests ───────────────────────────────────────────── */}
      <section className={card}>
        <p className={eyebrow}>Bulk</p>
        <h3 className={`mt-1 ${sectionTitle}`}>Save a whole list</h3>
        <p className={`mt-1 ${muted}`}>
          One guest per line — paste straight from a spreadsheet or type them in.
          Columns: name, phone, RSVP, note (all but the name are optional).
        </p>

        <textarea
          value={bulkText}
          onChange={(event) => setBulkText(event.target.value)}
          rows={7}
          className={`${field} mt-4 resize-y font-mono text-[0.8125rem] leading-relaxed`}
          placeholder={`Nimal Perera, 0771234567, joining, Vegetarian\nAmma, 0779876543, not sure\nSunil Silva`}
        />

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void saveBulk()}
            disabled={busy === "bulk" || !parsed || parsed.guests.length === 0}
            className={`${primaryButton} w-auto`}
          >
            {busy === "bulk" ? "Saving…" : "Save list"}
          </button>
          <button
            type="button"
            onClick={() => setBulkText("")}
            className={`${secondaryButton} px-3 py-1.5 text-xs`}
          >
            Clear
          </button>
          {parsed ? (
            <p className="text-xs text-ink-400">
              {parsed.guests.length} guest{parsed.guests.length === 1 ? "" : "s"} ready — up to{" "}
              {MAX_BULK_GUESTS} per save. Duplicate phone numbers update the existing guest.
            </p>
          ) : null}
        </div>

        {parsed && parsed.errors.length > 0 ? (
          <ul className={`mt-3 space-y-1 ${notice.warning}`}>
            {parsed.errors.slice(0, 4).map((error) => (
              <li key={error}>{error}</li>
            ))}
            {parsed.errors.length > 4 ? (
              <li>…and {parsed.errors.length - 4} more line(s).</li>
            ) : null}
          </ul>
        ) : null}
      </section>

      {/* ── the list ──────────────────────────────────────────────── */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className={sectionTitle}>Guest list</h3>
          <span className="text-xs text-ink-300">
            {counts.all} guest{counts.all === 1 ? "" : "s"}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filter === item.value
                  ? "bg-petal-600 text-white"
                  : "border border-ink-200 bg-white text-ink-500 hover:border-gold-500/60 hover:text-ink-900"
              }`}
              aria-pressed={filter === item.value}
            >
              {item.label} · {item.count}
            </button>
          ))}

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={`${field} mt-0 ml-auto w-full py-2 text-xs sm:w-56`}
            placeholder="Search name, phone or note"
            aria-label="Search guests"
          />
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-ink-400">Loading your guests…</p>
        ) : visible.length === 0 ? (
          <p className="mt-4 text-sm text-ink-400">
            {guests.length === 0
              ? "No guests yet — save the first one above, or paste a whole list."
              : "No guest matches that filter."}
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {visible.map((guest) => (
              <li key={guest.id} className="rounded-xl border border-ink-200/80 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink-900">{guest.name}</span>
                  <span className="text-xs text-ink-400">
                    {guest.phone ? prettyPhone(guest.phone) : "no phone number"}
                  </span>

                  <select
                    value={guest.rsvp}
                    onChange={(event) =>
                      void changeRsvp(guest, event.target.value as RsvpStatus)
                    }
                    disabled={busy === guest.id}
                    aria-label={`RSVP for ${guest.name}`}
                    className={`ml-auto cursor-pointer rounded-full border-0 px-2.5 py-1 text-xs font-medium outline-none transition disabled:opacity-60 ${RSVP_BADGE[guest.rsvp]}`}
                  >
                    {RSVP_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setNoteFor(noteFor === guest.id ? null : guest.id);
                      setNoteDraft(guest.note);
                    }}
                    className={`${secondaryButton} px-2.5 py-1 text-xs`}
                  >
                    {guest.note ? "Note" : "Add note"}
                  </button>

                  {confirmId === guest.id ? (
                    <button
                      type="button"
                      onClick={() => void removeGuest(guest)}
                      disabled={busy === guest.id}
                      className="rounded-lg bg-petal-700 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-petal-600 disabled:opacity-60"
                    >
                      {busy === guest.id ? "Removing…" : "Confirm"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(guest.id)}
                      className="rounded-lg border border-ink-200 px-2.5 py-1 text-xs font-medium text-ink-500 transition hover:border-petal-400 hover:text-petal-700"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {noteFor === guest.id ? (
                  <div className="mt-2 space-y-2">
                    <textarea
                      value={noteDraft}
                      onChange={(event) => setNoteDraft(event.target.value)}
                      rows={2}
                      maxLength={MAX_NOTE_LENGTH}
                      className={`${field} mt-0 resize-y text-sm`}
                      placeholder="Anything to remember about this guest…"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void saveNote(guest)}
                        disabled={busy === guest.id}
                        className={`${primaryButton} w-auto px-3 py-1.5 text-xs`}
                      >
                        {busy === guest.id ? "Saving…" : "Save note"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNoteFor(null);
                          setNoteDraft("");
                        }}
                        className={`${secondaryButton} px-3 py-1.5 text-xs`}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : guest.note ? (
                  <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-ivory-50 p-2.5 text-xs text-ink-600">
                    {guest.note}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
