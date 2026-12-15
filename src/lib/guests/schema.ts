/**
 * Guests & RSVP — `users/{uid}/guests/{id}`.
 *
 * Shared by the API route (server-side validation) and the dashboard page
 * (parsing a pasted list), so it stays free of any Node-only imports.
 */

import { normalizePhone } from "../sms/phone";

/** The three answers of the RSVP dropdown. */
export const RSVP_OPTIONS = [
  { value: "joining", label: "I'm joining", hint: "Comes to the wedding" },
  { value: "not_sure", label: "Not sure yet", hint: "Still deciding" },
  { value: "cannot", label: "Sorry, I can't join", hint: "Sends regrets" },
] as const;

export type RsvpStatus = (typeof RSVP_OPTIONS)[number]["value"];

/** Anyone saved from a list before they have replied is "not sure yet". */
export const DEFAULT_RSVP: RsvpStatus = "not_sure";

export const MAX_BULK_GUESTS = 200;
export const MAX_NAME_LENGTH = 120;
export const MAX_NOTE_LENGTH = 500;
/** How many guests the dashboard loads in one go. */
export const LIST_LIMIT = 1000;

/** What the browser sends when saving a guest. */
export type GuestInput = {
  name: string;
  /** E.164 (`+94771234567`) or `""` when there is no number. */
  phone: string;
  rsvp: RsvpStatus;
  note: string;
};

/** What the API returns. */
export type Guest = {
  id: string;
  name: string;
  phone: string | null;
  rsvp: RsvpStatus;
  note: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export function isRsvpStatus(value: unknown): value is RsvpStatus {
  return value === "joining" || value === "not_sure" || value === "cannot";
}

export function rsvpLabel(value: RsvpStatus): string {
  return RSVP_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

/**
 * Tolerant RSVP reader for pasted lists: "yes", "coming", "maybe",
 * "can't come", "1"/"0" and the labels themselves all map to a status.
 */
export function parseRsvp(text: string): RsvpStatus | null {
  const value = text.trim().toLowerCase().replace(/[’`]/g, "'").replace(/[.!]+$/g, "");
  if (!value) return null;

  if (/^(1|y|yes|j|join|joining|joined|coming|attend|attends|attending|accept|accepted|in|true|sure|definitely)$/.test(value)) {
    return "joining";
  }
  if (/^(0|n|no|not coming|notcoming|cannot|can not|can't|wont|won't|decline|declined|absent|false|nope)$/.test(value)) {
    return "cannot";
  }
  if (/^(maybe|not sure|notsure|not-sure|unsure|undecided|pending|\?)$/.test(value)) {
    return "not_sure";
  }

  if (/can'?t|cannot|not coming|won'?t|declin|absent/.test(value)) return "cannot";
  if (/not\s*sure|maybe|unsure|undecid/.test(value)) return "not_sure";
  if (/join|yes|coming|attend|accept/.test(value)) return "joining";

  return null;
}

export type GuestValidation =
  | { ok: true; guest: GuestInput }
  | { ok: false; error: string };

/** Validates one guest coming in as JSON. */
export function normalizeGuest(input: unknown): GuestValidation {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "Every guest must be an object." };
  }

  const record = input as Record<string, unknown>;

  const name =
    typeof record.name === "string" ? record.name.trim().replace(/\s+/g, " ") : "";
  if (!name) return { ok: false, error: "Every guest needs a name." };
  if (name.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `Names are limited to ${MAX_NAME_LENGTH} characters.` };
  }

  const phoneRaw = typeof record.phone === "string" ? record.phone.trim() : "";
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  if (phoneRaw && !phone) {
    return {
      ok: false,
      error: `“${phoneRaw}” is not a phone number. Use 0771234567 or +94771234567.`,
    };
  }

  const rsvp = isRsvpStatus(record.rsvp) ? record.rsvp : DEFAULT_RSVP;
  const note =
    typeof record.note === "string" ? record.note.trim().slice(0, MAX_NOTE_LENGTH) : "";

  return { ok: true, guest: { name, phone: phone ?? "", rsvp, note } };
}

export type ParsedList = { guests: GuestInput[]; errors: string[] };

/**
 * Parses a pasted guest list — one guest per line, columns separated by a tab
 * (straight from a spreadsheet) or a comma:
 *
 * ```
 * Nimal Perera, 0771234567, joining, Vegetarian
 * Amma                 maybe
 * Sunil
 * ```
 *
 * `name` is required; the phone, RSVP and note are optional and may be given in
 * any order after the name.
 */
export function parseGuestLines(text: string): ParsedList {
  const guests: GuestInput[] = [];
  const errors: string[] = [];
  const byKey = new Map<string, GuestInput>();

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;

    const lineNo = index + 1;
    const columns = (line.includes("\t") ? line.split("\t") : line.split(","))
      // "Name,\tphone" (a spreadsheet cell ending in a comma) keeps its comma.
      .map((column) => column.replace(/^,+|,+$/g, "").trim())
      .filter((column, columnIndex, all) => column !== "" || columnIndex < all.length - 1);

    const name = (columns.shift() ?? "").replace(/\s+/g, " ");
    if (!name) {
      errors.push(`Line ${lineNo}: missing a name.`);
      return;
    }
    if (name.length > MAX_NAME_LENGTH) {
      errors.push(`Line ${lineNo}: the name is longer than ${MAX_NAME_LENGTH} characters.`);
      return;
    }

    let phone = "";
    let rsvp: RsvpStatus | null = null;
    const noteParts: string[] = [];

    for (const column of columns) {
      if (!phone && /\d/.test(column)) {
        const candidate = normalizePhone(column);
        if (candidate) {
          phone = candidate;
          continue;
        }
        errors.push(`Line ${lineNo}: “${column}” is not a phone number.`);
        return;
      }
      const status: RsvpStatus | null = rsvp ? null : parseRsvp(column);
      if (status) {
        rsvp = status;
        continue;
      }
      noteParts.push(column);
    }

    const guest: GuestInput = {
      name,
      phone,
      rsvp: rsvp ?? DEFAULT_RSVP,
      note: noteParts.join(", ").slice(0, MAX_NOTE_LENGTH),
    };

    const key = guest.phone || `name:${guest.name.toLowerCase()}`;
    const previous = byKey.get(key);
    if (previous) {
      // Same person twice in one paste — the later line wins.
      guests[guests.indexOf(previous)] = guest;
      byKey.set(key, guest);
      return;
    }

    byKey.set(key, guest);
    guests.push(guest);
  });

  if (guests.length > MAX_BULK_GUESTS) {
    errors.push(`Only ${MAX_BULK_GUESTS} guests per save — split the rest into a second list.`);
    return { guests: guests.slice(0, MAX_BULK_GUESTS), errors };
  }

  return { guests, errors };
}
