import { GuestBook } from "@/components/guests/GuestBook";
import { eyebrow, muted } from "@/lib/ui";

// Client-gated pages (AuthGuard) — opt out of instant-navigation validation.
export const instant = false;

export const metadata = { title: "Guests" };

export default function GuestsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>Guest list</p>
        <h2 className="mt-1 font-serif text-2xl tracking-tight text-ink-900">Guests & RSVP</h2>
        <p className={`mt-2 ${muted}`}>
          Save everyone you are inviting — name, phone number, RSVP and a note — one at a time
          or a whole list at once. Everything lands in your Firestore guest list.
        </p>
      </div>
      <GuestBook />
    </div>
  );
}
