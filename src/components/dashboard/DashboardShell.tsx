"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { AuthGuard } from "@/components/auth/AuthGuard";
import { useAuth } from "@/components/auth/AuthProvider";
import { APP_NAME } from "@/lib/brand";

const NAV = [
  {
    href: "/dashboard",
    label: "Overview",
    icon: (
      <path d="M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6V11h-6v9Zm0-16v5h6V4h-6Z" strokeLinecap="round" />
    ),
  },
  {
    href: "/dashboard/messages",
    label: "Messages",
    icon: (
      <path
        d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4 3v-3H6a2 2 0 0 1-2-2V6Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  {
    href: "/dashboard/guests",
    label: "Guests",
    icon: (
      <path
        d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 19v-2c0-1.7 2-3 4.5-3s4.5 1.3 4.5 3v2H3Zm11.5 0v-2c0-1.3-.7-2.3-1.8-3H15c2.5 0 4.5 1.3 4.5 3v2h-5Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  {
    href: "/dashboard/templates",
    label: "Templates",
    icon: (
      <path
        d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Zm2 10 3.5-4 2.5 2.8L15 11l3 5H6Zm8-6.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  {
    href: "/dashboard/profile",
    label: "Profile",
    icon: (
      <path
        d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-3.9 0-7 2.2-7 5v1h14v-1c0-2.8-3.1-5-7-5Z"
        strokeLinecap="round"
      />
    ),
  },
  {
    href: "/dashboard/settings",
    label: "Settings",
    icon: (
      <path
        d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8-3.5c0-.4 0-.8-.1-1.2l2-1.5-2-3.4-2.3 1a8 8 0 0 0-2-1.2L15.2 3H8.8l-.4 2.7c-.7.3-1.4.7-2 1.2l-2.3-1-2 3.4 2 1.5a8.6 8.6 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1c.6.5 1.3.9 2 1.2l.4 2.7h6.4l.4-2.7c.7-.3 1.4-.7 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z"
        strokeLinecap="round"
      />
    ),
  },
] as const;

function initials(name: string | null, email: string | null) {
  const source = name?.trim() || email?.split("@")[0] || "U";
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function Avatar({ src, name, email }: { src: string | null; name: string | null; email: string | null }) {
  if (src) {
    return (
      // Firebase Storage URLs are not in next.config images.remotePatterns.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className="h-9 w-9 rounded-full object-cover ring-1 ring-ink-200" />
    );
  }
  return (
    <span className="grid h-9 w-9 place-items-center rounded-full bg-blush-100 text-xs font-semibold text-petal-600 ring-1 ring-petal-200">
      {initials(name, email)}
    </span>
  );
}

function DashboardFrame({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const current = NAV.find((item) => item.href === pathname) ?? NAV[0];

  const sidebar = (
    <div className="relative z-10 flex h-full flex-col gap-6 p-4">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-2 py-1">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-sm font-bold text-white shadow-sm">
          {APP_NAME.charAt(0)}
        </span>
        <span className="font-serif text-base font-semibold uppercase tracking-[0.18em] text-ink-900">
          {APP_NAME}
        </span>
      </Link>

      <nav className="flex flex-1 flex-col gap-1">
        {NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                active
                  ? "bg-blush-100 text-petal-700 ring-1 ring-petal-200/70"
                  : "text-ink-500 hover:bg-ivory-200 hover:text-ink-900"
              }`}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                {item.icon}
              </svg>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => void signOut()}
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-ink-500 transition hover:bg-ivory-200 hover:text-ink-900"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M15 12H4m4-4-4 4 4 4M10 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Sign out
      </button>
    </div>
  );

  return (
    <div className="vowora-canvas relative isolate min-h-screen">
      {/* Watercolour flowers — the same asset as the sign-in screens, quieter.
          Clipped by their own layer so the sticky header keeps working. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="vowora-flowers vowora-flowers-soft" />
        <div className="vowora-flowers vowora-flowers-faint" />
      </div>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-ink-200 bg-white/85 backdrop-blur lg:block">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {menuOpen ? (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-ink-900/30 backdrop-blur-[1px]"
          />
          <aside className="absolute inset-y-0 left-0 z-10 w-64 border-r border-ink-200 bg-white">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-ink-200 bg-white/80 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-ink-200 text-ink-500 transition hover:border-gold-500/60 hover:text-ink-900 lg:hidden"
            aria-label="Open menu"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            </svg>
          </button>

          <h1 className="flex-1 text-sm font-semibold tracking-wide text-ink-900">{current.label}</h1>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-ink-900">{user?.displayName ?? "Guest"}</p>
              <p className="text-[0.6875rem] text-ink-400">{user?.email}</p>
            </div>
            <Avatar src={user?.photoURL ?? null} name={user?.displayName ?? null} email={user?.email ?? null} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:py-10">{children}</main>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <DashboardFrame>{children}</DashboardFrame>
    </AuthGuard>
  );
}
