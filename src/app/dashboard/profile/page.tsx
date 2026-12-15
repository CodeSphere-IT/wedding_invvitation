import { ProfileForm } from "@/components/profile/ProfileForm";

// Client-gated pages (AuthGuard) — opt out of instant-navigation validation.
export const instant = false;

export const metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900">Your profile</h2>
        <p className="mt-1 text-sm text-zinc-500">
          This is how you appear across the dashboard. Changes are saved to Firebase.
        </p>
      </div>
      <ProfileForm />
    </div>
  );
}
