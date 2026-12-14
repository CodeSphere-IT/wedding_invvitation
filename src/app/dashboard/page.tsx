import { Overview } from "@/components/dashboard/Overview";

// Client-gated pages (AuthGuard) — opt out of instant-navigation validation.
export const instant = false;

export const metadata = { title: "Overview" };

export default function DashboardPage() {
  return <Overview />;
}
