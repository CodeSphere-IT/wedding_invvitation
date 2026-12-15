import { ProfileForm } from "@/components/profile/ProfileForm";
import { eyebrow, muted } from "@/lib/ui";

// Client-gated pages (AuthGuard) — opt out of instant-navigation validation.
export const instant = false;

export const metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>Account</p>
        <h2 className="mt-1 font-serif text-2xl tracking-tight text-ink-900">Your profile</h2>
        <p className={`mt-2 ${muted}`}>
          This is how you appear across the dashboard. Changes are saved to Firebase.
        </p>
      </div>
      <ProfileForm />
    </div>
  );
}
