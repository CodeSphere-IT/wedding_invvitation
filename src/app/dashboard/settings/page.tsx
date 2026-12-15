import { AccountSettings } from "@/components/settings/AccountSettings";

// Client-gated pages (AuthGuard) — opt out of instant-navigation validation.
export const instant = false;

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900">Account settings</h2>
        <p className="mt-1 text-sm text-zinc-500">Security, verification and account removal.</p>
      </div>
      <AccountSettings />
    </div>
  );
}
