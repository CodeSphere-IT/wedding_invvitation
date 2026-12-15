import { SmsComposer } from "@/components/messages/SmsComposer";
import { eyebrow, muted } from "@/lib/ui";

// Client-gated pages (AuthGuard) — opt out of instant-navigation validation.
export const instant = false;

export const metadata = { title: "Messages" };

export default function MessagesPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>Reach out</p>
        <h2 className="mt-1 font-serif text-2xl tracking-tight text-ink-900">Messages</h2>
        <p className={`mt-2 ${muted}`}>
          Send an SMS and see exactly what it costs before it leaves the app.
        </p>
      </div>
      <SmsComposer />
    </div>
  );
}
