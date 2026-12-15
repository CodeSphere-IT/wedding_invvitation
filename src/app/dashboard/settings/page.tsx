import { AccountSettings } from "@/components/settings/AccountSettings";
import { eyebrow, muted } from "@/lib/ui";

// Client-gated pages (AuthGuard) — opt out of instant-navigation validation.
export const instant = false;

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>Account</p>
        <h2 className="mt-1 font-serif text-2xl tracking-tight text-ink-900">Account settings</h2>
        <p className={`mt-2 ${muted}`}>
          Security, verification and account removal.
        </p>
      </div>
      <AccountSettings />
    </div>
  );
}
